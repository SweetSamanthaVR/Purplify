// Run with: node --test tests/audit-regressions.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = (file) => fs.readFileSync(path.join(__dirname, '..', 'extension', file), 'utf8');
// Evaluate selected production functions without bootstrapping extension APIs.
// Keep these source delimiters aligned when moving or renaming those functions.
const section = (text, start, end) => text.slice(text.indexOf(start), text.indexOf(end));

// Minimal DOM fixture for the element operations under test.
function fixture() {
  const document = { activeElement: null };
  class Element {
    constructor(tag = 'div') {
      this.tag = tag; this.children = []; this.dataset = {}; this.attrs = {};
      this.className = ''; this.textContent = ''; this.nodeType = 1;
      this.classList = { contains: (name) => this.className.split(' ').includes(name) };
    }
    append(...nodes) { nodes.forEach((node) => { node.parentElement = this; this.children.push(node); }); }
    prepend(node) { node.parentElement = this; this.children.unshift(node); }
    contains(node) { return this === node || this.children.some((child) => child.contains(node)); }
    replaceChildren() { if (this.contains(document.activeElement)) document.activeElement = null; this.children = []; }
    remove() { if (this.contains(document.activeElement)) document.activeElement = null; if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((node) => node !== this); }
    matches(selector) {
      if (selector === '[data-category-slug]') return Boolean(this.dataset.categorySlug);
      if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
      return selector === this.tag;
    }
    closest(selector) { return this.matches(selector) ? this : this.parentElement?.closest(selector); }
    querySelectorAll(selector) { return this.children.flatMap((child) => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)]); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    setAttribute(key, value) { this.attrs[key] = value; }
    removeAttribute(key) { delete this.attrs[key]; }
    hasAttribute(key) { return key in this.attrs; }
    addEventListener() {}
    focus() { document.activeElement = this; }
  }
  document.createElement = (tag) => new Element(tag);
  return { document, Element };
}

test('exported settings with long category names remain importable', () => {
  const text = source('popup.js');
  const context = vm.createContext({});
  vm.runInContext(section(text, '  const COUNT_DEFAULTS', '  const hideAllViewCounts') + section(text, '  function normaliseUsername', '  function settingsBackupFilename'), context);
  assert.equal(vm.runInContext(`(() => {
    const settings = buildCurrentSettings({homepageCategories:[{name:'A'.repeat(81),slug:'a'}]});
    const backup = JSON.parse(JSON.stringify({format:BACKUP_FORMAT,schemaVersion:1,settings}));
    return validateImportedSettings(backup).homepageCategories[0].name.length;
  })()`, context), 81);
  assert.throws(() => vm.runInContext(`validateImportedSettings({format:BACKUP_FORMAT,schemaVersion:1,settings:{...buildCurrentSettings({}),homepageCategories:[{name:' ',slug:'a'}]}})`, context), /invalid homepage category entry/);
});

test('recycled promotion controls are restored after text changes or removal', () => {
  const { document, Element } = fixture();
  const button = new Element('button');
  const context = vm.createContext({document, Element, button, Node:{TEXT_NODE:3}, settings:{hideTopNavAdFree:true}, TOP_NAV_PROMO_SELECTOR:'button', TOP_NAV_PROMO_RE:/^Try\s+1[- ]Month\s+Ad[- ]Free$/i, TOP_NAV_PROMO_ATTRIBUTE:'hidden'});
  vm.runInContext(section(source('content.js'), '  function normaliseText', '  function clearTopNavPromoHiding'), context);
  for (const textNode of [false, true]) {
    context.root = textNode ? {nodeType:3,parentElement:button} : button;
    button.textContent = 'Try 1-Month Ad-Free';
    vm.runInContext('inspectTopNavPromoSubtree(root)', context);
    assert.equal(button.attrs.hidden, 'true');
    button.textContent = 'Notifications';
    vm.runInContext('inspectTopNavPromoSubtree(root)', context);
    assert.equal(button.attrs.hidden, undefined);
    button.textContent = '';
    vm.runInContext('inspectTopNavPromoSubtree(root)', context);
    assert.equal(button.attrs.hidden, undefined);
  }
});

test('popup rerenders retain category arrow focus and choose an enabled arrow at a boundary', () => {
  const { document, Element } = fixture();
  const categoryList = new Element('ul');
  const categories = [{name:'A',slug:'a'},{name:'B',slug:'b'},{name:'C',slug:'c'}];
  const context = vm.createContext({document, categoryList, categoryEmptyState:{}, homepageCategories:categories});
  vm.runInContext(section(source('popup.js'), '  function renderCategoryList', '  function renderStreamerList'), context);
  vm.runInContext("renderCategoryList({slug:'b',direction:'1'})", context);
  assert.equal(document.activeElement.dataset.categorySlug, 'b');
  assert.equal(document.activeElement.dataset.direction, '1');
  categories.push(categories.splice(1,1)[0]);
  vm.runInContext('renderCategoryList()', context);
  assert.equal(document.activeElement.dataset.categorySlug, 'b');
  assert.equal(document.activeElement.dataset.direction, '-1');
  assert.equal(document.activeElement.disabled, false);
});

test('homepage rebuilds retain arrow and edit-button focus', () => {
  const { document, Element } = fixture();
  const host = new Element('main');
  let existing;
  let order = ['a','b','c'];
  const build = () => {
    const root = new Element();
    const edit = new Element('button'); edit.className = 'stc-edit-categories'; root.append(edit);
    order.forEach((slug,index) => {
      const card = new Element(); card.dataset.categorySlug = slug;
      for (const delta of [-1,1]) { const button = new Element('button'); button.dataset.direction = String(delta); button.disabled = index + delta < 0 || index + delta >= order.length; card.append(button); }
      root.append(card);
    });
    return root;
  };
  document.getElementById = () => existing;
  const context = vm.createContext({document, settings:{replaceHomepage:true}, isHomepageRoute:()=>true, findHomepageHost:()=>host, HOMEPAGE_ID:'home', HOMEPAGE_HOST_ATTRIBUTE:'host', syncMiniPlayerPath:()=>{}, buildCustomHomepage:build, removeCustomHomepage:()=>existing?.remove()});
  vm.runInContext(section(source('content.js'), '  function syncCustomHomepage', '  function scheduleHomepageSync'), context);
  const render = () => { vm.runInContext('syncCustomHomepage({force:true})',context); existing = host.children[0]; };
  render();
  existing.children[2].children[1].focus();
  order = ['a','c','b'];
  render();
  assert.equal(document.activeElement.parentElement.dataset.categorySlug, 'b');
  assert.equal(document.activeElement.dataset.direction, '-1');
  existing.children[0].focus();
  render();
  assert.equal(document.activeElement.className, 'stc-edit-categories');
});
