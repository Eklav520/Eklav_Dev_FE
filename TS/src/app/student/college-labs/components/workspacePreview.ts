import { isAssetPath, type ProjectFile } from './workspaceShared'

/* The workspace's Preview panel: builds the HTML document shown in the sandboxed iframe.
   - web:     index.html with its local CSS/JS inlined.
   - react:   every .jsx/.tsx/.js file compiled with Babel, angular: every .ts file compiled with TypeScript,
   - reactnative: compiled like React; "react-native" is react-native-web behind a small shim that makes it
              behave like Android (AppRegistry mounts the app, Platform.OS is "android", Alert / ToastAndroid /
              the back button work). Shown in a phone frame by the workspace.
              both linked as ES modules through an import map. npm packages listed in package.json are
              loaded from esm.sh, so "npm install" in the Terminal only has to edit package.json.
   The iframe is sandboxed without allow-same-origin, so nothing in it can reach this app. */

const dirName = (path: string) => (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '')

// Forwards console output and errors to the Console panel; links that would leave the page are stopped
// The preview is a sandboxed srcdoc frame (origin "null"): Chrome refuses history.pushState/replaceState
// with a URL there (SecurityError), which breaks Angular's router and any SPA router. HISTORY_SHIM keeps the
// call working and moves the #fragment with location.hash, which the frame does allow.
// (location.replace('#…') is not used: it resolves against the parent page and would navigate away.)
const HISTORY_SHIM = `(function(){var H=window.history;['pushState','replaceState'].forEach(function(m){var o=H[m];H[m]=function(st,t,u){try{return o.call(H,st,t,u)}catch(e){try{o.call(H,st,t)}catch(_){}if(u!=null){var x=String(u),i=x.indexOf('#');if(i>=0){var h=x.slice(i+1);if(location.hash.slice(1)!==h)location.hash=h}}}}})})();`
// Errors (incl. DOMException) read as "Name: message", not "{}"
const FMT = `function f(x){try{if(x&&typeof x==='object'&&(x instanceof Error||(typeof x.message==='string'&&typeof x.name==='string'))){var m=(x.name&&x.name!=='Error'?x.name+': ':'')+x.message;var st=String(x.stack||'').split('\\n').slice(1,3).join(' ').trim();return st?m+'  '+st:m}return typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}}`
// Tells the workspace when the page has painted something, so it can drop its loading spinner:
// any visible text or a media/form element in <body> (watched with a MutationObserver), the first error,
// page load for plain HTML, or 20 s at the latest.
const READY_SIGNAL = `var R=0,Q=0;function ready(){if(R)return;R=1;try{mo.disconnect()}catch(e){}try{parent.postMessage({__mpWorkspace:1,ready:1},'*')}catch(e){}}function painted(){var b=document.body;if(!b)return 0;var els=[b].concat(Array.prototype.slice.call(b.querySelectorAll('*')));for(var i=0;i<els.length;i++){var el=els[i],t=el.tagName;if(/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(t))continue;if(/^(IMG|CANVAS|SVG|VIDEO|INPUT|BUTTON|IFRAME|TEXTAREA|SELECT)$/i.test(t))return 1;for(var n=el.firstChild;n;n=n.nextSibling)if(n.nodeType===3&&n.nodeValue.trim())return 1}return 0}function check(){if(R||Q)return;Q=1;Promise.resolve().then(function(){Q=0;if(!R&&painted())ready()})}var mo=new MutationObserver(check);mo.observe(document.documentElement,{childList:true,subtree:true,characterData:true});setTimeout(ready,20000);window.addEventListener('load',function(){if(!window.__mpModule)ready();else check()});`
const CONSOLE_BRIDGE = `<script>${HISTORY_SHIM}(function(){${FMT}${READY_SIGNAL}function s(l,a){if(l==='error')ready();try{parent.postMessage({__mpWorkspace:1,level:l,text:Array.prototype.map.call(a,f).join(' ')},'*')}catch(e){}}['log','info','warn','error'].forEach(function(l){var o=console[l];console[l]=function(){s(l,arguments);o.apply(console,arguments)}});window.addEventListener('error',function(e){s('error',[e.message+(e.lineno?' (line '+e.lineno+')':'')])});window.addEventListener('unhandledrejection',function(e){s('error',[e.reason])});document.addEventListener('click',function(e){if(e.defaultPrevented)return;var a=e.target.closest&&e.target.closest('a[href]');if(a&&!/^#/.test(a.getAttribute('href')||'')){e.preventDefault();s('info',['Navigation to '+a.getAttribute('href')+' is disabled in preview'])}})})();</script>`
const HEAD_RE = /<head(\s[^>]*)?>/i

const resolvePath = (from: string, ref: string) => {
  const parts = dirName(from) ? dirName(from).split('/') : []
  ref.replace(/^\.\//, '').split('/').forEach(seg => { if (seg === '..') parts.pop(); else if (seg && seg !== '.') parts.push(seg) })
  return parts.join('/')
}
const inlineAssets = (html: string, htmlPath: string, byPath: Map<string, string>) => html
  .replace(/<link\b[^>]*href=["']([^"']+\.css)["'][^>]*>/gi, (tag, href) => {
    const css = byPath.get(resolvePath(htmlPath, href.replace(/^\//, '')))
    return css == null ? tag : `<style>/* ${href} */\n${css.replace(/<\/style/gi, '<\\/style')}</style>`
  })
  .replace(/<script\b([^>]*)\bsrc=["']([^"']+\.js)["']([^>]*)><\/script>/gi, (tag, pre, src, post) => {
    const js = byPath.get(resolvePath(htmlPath, src.replace(/^\//, '')))
    return js == null ? tag : `<script${pre}${post}>/* ${src} */\n${js.replace(/<\/script/gi, '<\\/script')}</script>`
  })
/* ---------- images: "logo.png", "/images/logo.png", url(../img/bg.jpg) → the uploaded file's data URL ---------- */
const ASSET_REF = /(["'`])((?:\.{0,2}\/)?[\w@\-./]+\.(?:png|jpe?g|gif|webp|svg|ico|bmp|avif))\1|url\(\s*["']?((?:\.{0,2}\/)?[\w@\-./]+\.(?:png|jpe?g|gif|webp|svg|ico|bmp|avif))["']?\s*\)/gi
const findAsset = (fromPath: string, ref: string, assets: Map<string, string>) => {
  const rooted = ref.replace(/^\/+/, '')
  // relative to the file, then the project root and the usual public / assets folders
  const candidates = ref.startsWith('/') ? [] : [resolvePath(fromPath, ref)]
  candidates.push(rooted, `public/${rooted}`, `src/${rooted}`, `src/assets/${rooted.replace(/^assets\//, '')}`, `public/assets/${rooted.replace(/^assets\//, '')}`)
  for (const c of candidates) if (assets.has(c)) return assets.get(c)!
  return null
}
const replaceAssetRefs = (text: string, fromPath: string, assets: Map<string, string>) => {
  if (!assets.size) return text
  return text.replace(ASSET_REF, (match, quote, quoted, inUrl, offset: number, whole: string) => {
    const ref = quoted || inUrl
    // leave `import logo from './logo.png'` to the module loader
    if (quote && /(\bfrom|\bimport)\s*\(?\s*$/.test(whole.slice(Math.max(0, offset - 40), offset))) return match
    const data = findAsset(fromPath, ref, assets)
    if (!data) return match
    return quote ? `${quote}${data}${quote}` : `url("${data}")`
  })
}
/** Every text file with its image references swapped for data URLs; images themselves unchanged. */
const prepareFiles = (files: ProjectFile[]) => {
  const assets = new Map(files.filter(f => isAssetPath(f.path)).map(f => [f.path, f.content]))
  return new Map(files.map(f => [f.path, isAssetPath(f.path) || !/\.(html?|css|jsx?|tsx?)$/i.test(f.path) ? f.content : replaceAssetRefs(f.content, f.path, assets)]))
}

const withBridge = (html: string) => (HEAD_RE.test(html) ? html.replace(HEAD_RE, m => `${m}${CONSOLE_BRIDGE}`) : CONSOLE_BRIDGE + html)
const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c')

export const buildWebPreview = (files: ProjectFile[], htmlPath: string) => {
  const byPath = prepareFiles(files)
  const page = byPath.get(htmlPath)
  if (page == null) return ''
  return withBridge(inlineAssets(page, htmlPath, byPath))
}

export const pageTitle = (files: ProjectFile[], htmlPath: string) =>
  (files.find(f => f.path === htmlPath)?.content.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim()

/* ---------- package.json ---------- */

/** package.json "dependencies" (null when the file is not valid JSON). */
export const readDependencies = (files: ProjectFile[]): Record<string, string> | null => {
  const pkg = files.find(f => f.path === 'package.json')
  if (!pkg) return {}
  try {
    const parsed = JSON.parse(pkg.content)
    return parsed && typeof parsed.dependencies === 'object' && parsed.dependencies ? { ...parsed.dependencies } : {}
  } catch { return null }
}
/** "^1.7.2" → "1.7.2", ">=2 <3" → "2"; anything unusable → "latest". */
export const exactVersion = (range: string) => (String(range || '').match(/\d+(?:\.\d+){0,2}(?:-[\w.]+)?/) || ['latest'])[0]

/* ---------- module previews (React / Angular) ---------- */

const ESM = 'https://esm.sh'
const REACT_DEFAULT = '18.3.1'
const NG = '17.3.12'
const NG_PACKAGES = ['core', 'common', 'compiler', 'platform-browser', 'platform-browser-dynamic', 'forms', 'router', 'animations']

type Mode = 'react' | 'angular'
type PreviewMode = Mode | 'reactnative'
type RuntimeConfig = {
  mode: Mode                        // the compiler: React Native compiles like React
  autoMount?: boolean               // React Native: mount the entry's default export if it registered nothing
  imports: Record<string, string>   // packages the framework itself needs (always available)
  deps: Record<string, string>      // package.json dependencies → exact versions
  depsError: boolean
  external: string                  // packages esm.sh must leave to the import map, so there is one copy of each
  preload: string[]                 // imported, in order, before the entry module
}

const reactConfig = (deps: Record<string, string>): Omit<RuntimeConfig, 'deps' | 'depsError'> => {
  const v = exactVersion(deps.react || REACT_DEFAULT)
  const dv = exactVersion(deps['react-dom'] || v)
  return {
    mode: 'react',
    imports: {
      'react': `${ESM}/react@${v}`,
      'react/jsx-runtime': `${ESM}/react@${v}/jsx-runtime`,
      'react/jsx-dev-runtime': `${ESM}/react@${v}/jsx-dev-runtime`,
      'react-dom': `${ESM}/react-dom@${dv}?external=react`,
      'react-dom/client': `${ESM}/react-dom@${dv}/client?external=react`,
      'react-dom/server': `${ESM}/react-dom@${dv}/server?external=react`,
    },
    external: 'react,react-dom',
    preload: [],
  }
}
/* ---------- React Native (Android) ---------- */
const RNW = '0.19.12'
// "react-native" → react-native-web, plus the Android behaviour the web build leaves out.
// Plain ES module source; it runs inside the preview iframe.
const RN_SHIM = (url: string) => `import * as RN from ${JSON.stringify(url)};
export * from ${JSON.stringify(url)};
var bind = function (t, k) { var v = t[k]; return typeof v === 'function' ? v.bind(t) : v; };
var root = function () { return document.getElementById('root'); };
// AppRegistry.registerComponent('MyApp', () => App) in index.js also starts the app, as Android would
export var AppRegistry = new Proxy(RN.AppRegistry, { get: function (t, k) {
  if (k !== 'registerComponent') return bind(t, k);
  return function (name, get) {
    var r = t.registerComponent(name, get);
    if (!window.__rnStarted) { window.__rnStarted = 1; setTimeout(function () { t.runApplication(name, { rootTag: root() }); }); }
    return r;
  };
} });
export var Platform = new Proxy(RN.Platform, { get: function (t, k) {
  if (k === 'OS') return 'android';
  if (k === 'Version') return 34;
  if (k === 'select') return function (o) { return 'android' in o ? o.android : 'native' in o ? o.native : o.default; };
  return bind(t, k);
} });
var toast = function (msg, ms) {
  var el = document.createElement('div');
  el.textContent = String(msg);
  el.style.cssText = 'position:fixed;left:50%;bottom:56px;transform:translateX(-50%);max-width:80%;padding:9px 16px;border-radius:20px;background:rgba(48,48,48,.94);color:#fff;font:14px/1.35 Roboto,system-ui,sans-serif;text-align:center;z-index:99999;transition:opacity .3s';
  document.body.appendChild(el);
  setTimeout(function () { el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 300); }, ms || 2000);
};
export var ToastAndroid = { SHORT: 2000, LONG: 3500, TOP: 48, BOTTOM: 80, CENTER: 17,
  show: function (m, d) { toast(m, d); }, showWithGravity: function (m, d) { toast(m, d); },
  showWithGravityAndOffset: function (m, d) { toast(m, d); } };
// Alert.alert(title, message, buttons): one button → alert, more → confirm (OK = the last non-cancel button)
export var Alert = { alert: function (title, message, buttons) {
  var text = [title, message].filter(Boolean).join('\\n\\n');
  var bs = buttons || [];
  if (bs.length < 2) { window.alert(text); if (bs[0] && bs[0].onPress) bs[0].onPress(); return; }
  var cancel = bs.filter(function (b) { return b.style === 'cancel'; })[0] || bs[0];
  var ok = bs.filter(function (b) { return b !== cancel; }).pop();
  var b = window.confirm(text + '\\n\\nOK = ' + (ok.text || 'OK') + ',  Cancel = ' + (cancel.text || 'Cancel')) ? ok : cancel;
  if (b && b.onPress) b.onPress();
}, prompt: function (title, message, cb) { var v = window.prompt([title, message].filter(Boolean).join('\\n\\n')); if (v != null && typeof cb === 'function') cb(v); } };
// the phone frame's back button sends {__mpBack:1}; the newest listener that returns true handles it
var backs = [];
window.addEventListener('message', function (e) {
  if (!e.data || !e.data.__mpBack) return;
  for (var i = backs.length - 1; i >= 0; i--) if (backs[i]()) return;
  console.info('Back pressed: no BackHandler handled it, so Android would close the app');
});
export var BackHandler = {
  addEventListener: function (type, fn) { if (type === 'hardwareBackPress') backs.push(fn); return { remove: function () { backs = backs.filter(function (x) { return x !== fn; }); } }; },
  removeEventListener: function (type, fn) { backs = backs.filter(function (x) { return x !== fn; }); },
  exitApp: function () { console.info('BackHandler.exitApp(): the app would close on Android'); },
};
`
const reactNativeConfig = (deps: Record<string, string>): Omit<RuntimeConfig, 'deps' | 'depsError'> => {
  const base = reactConfig(deps)
  const data = (code: string) => 'data:text/javascript;charset=utf-8,' + encodeURIComponent(code)
  const rnw = `${ESM}/react-native-web@${exactVersion(deps['react-native-web'] || RNW)}?external=react,react-dom`
  return {
    ...base,
    imports: {
      ...base.imports,
      'react-native': data(RN_SHIM(rnw)),
      // Expo projects: registerRootComponent(App) and <StatusBar /> from expo-status-bar
      'expo': data("import { AppRegistry } from 'react-native';\nexport function registerRootComponent(C) { AppRegistry.registerComponent('main', function () { return C; }); }"),
      'expo-status-bar': data('export function StatusBar() { return null; }'),
    },
    external: 'react,react-dom,react-native',
    autoMount: true,
  }
}
const angularConfig = (): Omit<RuntimeConfig, 'deps' | 'depsError'> => {
  // "*" leaves every dependency of an Angular package to the import map
  const imports: Record<string, string> = {
    'rxjs': `${ESM}/*rxjs@7.8.1`,
    'rxjs/': `${ESM}/*rxjs@7.8.1/`,
    'tslib': `${ESM}/tslib@2.6.3`,
    'zone.js': `${ESM}/zone.js@0.14.10`,
  }
  NG_PACKAGES.forEach(p => {
    imports[`@angular/${p}`] = `${ESM}/*@angular/${p}@${NG}`
    imports[`@angular/${p}/`] = `${ESM}/*@angular/${p}@${NG}/`
  })
  return {
    mode: 'angular',
    imports,
    external: [...NG_PACKAGES.map(p => `@angular/${p}`), 'rxjs', 'tslib', 'zone.js'].join(','),
    preload: ['zone.js', '@angular/compiler'],   // the JIT compiler must exist before any decorator runs
  }
}

const COMPILERS: Record<Mode, string[]> = {
  react: ['https://unpkg.com/@babel/standalone@7.24.7/babel.min.js'],
  angular: [
    'https://unpkg.com/typescript@5.4.5/lib/typescript.js',
    'https://unpkg.com/reflect-metadata@0.2.2/Reflect.js',   // constructor injection reads design:paramtypes
  ],
}

/* Runs inside the preview iframe: serialised with toString, so it must stay self-contained, plain ES2017.
   Compiles every source file, rewrites imports to import-map keys, then imports the entry module. */
export function modulePreviewRuntime(FILES: Record<string, string>, ENTRY: string, CFG: RuntimeConfig) {
  var w = window as any
  w.__mpModule = 1   // the loading spinner waits for the app to paint, not for page load
  var post = function (data: any) { try { parent.postMessage(Object.assign({ __mpWorkspace: 1 }, data), '*') } catch (e) { /* ignore */ } }
  var showError = function (title: string, message: string) {
    var box = document.createElement('div')
    box.style.cssText = 'position:fixed;inset:0;z-index:99999;padding:20px 22px;overflow:auto;background:#1e1e1e;color:#fca5a5;font:13px/1.6 Consolas,monospace;white-space:pre-wrap'
    box.textContent = title + '\n\n' + message
    document.body.appendChild(box)
  }
  var normalize = function (p: string) {
    var out: string[] = []
    p.split('/').forEach(function (seg) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg) })
    return out.join('/')
  }
  var dir = function (p: string) { return p.indexOf('/') >= 0 ? p.slice(0, p.lastIndexOf('/')) : '' }
  var resolveFile = function (from: string, request: string, exts: string[]) {
    var target = normalize(request.charAt(0) === '/' ? request : (dir(from) ? dir(from) + '/' : '') + request)
    for (var i = 0; i < exts.length; i++) if (FILES[target + exts[i]] != null) return target + exts[i]
    return null
  }
  var EXTS = ['', '.jsx', '.js', '.tsx', '.ts', '.json', '.css', '/index.jsx', '/index.js', '/index.tsx', '/index.ts']
  var lineOf = function (text: string, needle: string) {
    var i = text.indexOf(needle)
    return i < 0 ? 1 : text.slice(0, i).split('\n').length
  }
  var failed = false
  var problem = function (file: string, line: number, column: number, message: string) {
    failed = true
    post({ problem: { file: file, line: line, column: column, message: message, severity: 'error' } })
  }
  var dataUrl = function (code: string) { return 'data:text/javascript;charset=utf-8,' + encodeURIComponent(code) }
  var key = function (path: string) { return '@ws/' + path }
  var imports: Record<string, string> = Object.assign({}, CFG.imports)

  post({ clearProblems: 1 })
  var babel = w.Babel
  var ts = w.ts
  if (CFG.mode === 'react' ? !babel : !ts || !w.Reflect || !w.Reflect.getOwnMetadata) {
    showError('Preview could not start', 'The compiler did not load. Check your internet connection and press reload.')
    return
  }
  if (CFG.depsError) problem('package.json', 1, 1, 'package.json is not valid JSON, so no packages could be loaded.')

  // "axios" → ("axios", ""), "@mui/material/Button" → ("@mui/material", "/Button")
  var splitPackage = function (spec: string) {
    var parts = spec.split('/')
    var n = spec.charAt(0) === '@' ? 2 : 1
    return { name: parts.slice(0, n).join('/'), sub: parts.length > n ? '/' + parts.slice(n).join('/') : '' }
  }
  var addPackage = function (spec: string, from: string, source: string) {
    if (imports[spec]) return
    for (var k in CFG.imports) if (k.charAt(k.length - 1) === '/' && spec.indexOf(k) === 0) return   // covered by a prefix entry
    var pkg = splitPackage(spec)
    var version = CFG.deps[pkg.name]
    if (!version) {
      problem(from, lineOf(source, spec), 1, 'Package "' + pkg.name + '" is not installed. Run: npm install ' + pkg.name)
      return
    }
    if (/\.css$/.test(pkg.sub)) {   // e.g. import 'bootstrap/dist/css/bootstrap.min.css'
      imports[spec] = dataUrl("var l=document.createElement('link');l.rel='stylesheet';l.href=" +
        JSON.stringify('https://cdn.jsdelivr.net/npm/' + pkg.name + '@' + version + pkg.sub) + ';document.head.appendChild(l);')
      return
    }
    var url = 'https://esm.sh/' + pkg.name + '@' + version + pkg.sub + '?external=' + CFG.external
    if (CFG.mode === 'react' && spec === 'react-router-dom') {
      // The preview has no real URL to change, so every router keeps its location in memory
      imports[spec] = dataUrl('export * from ' + JSON.stringify(url) + ';\nexport { MemoryRouter as BrowserRouter, MemoryRouter as HashRouter, createMemoryRouter as createBrowserRouter, createMemoryRouter as createHashRouter } from ' + JSON.stringify(url) + ';')
      return
    }
    imports[spec] = url
  }

  var compile = function (path: string, source: string): string | null {
    if (CFG.mode === 'react') {
      try {
        var presets: any[] = /\.tsx?$/.test(path) ? [['typescript', { isTSX: true, allExtensions: true }]] : []
        presets.push(['react', { runtime: 'automatic' }])
        return babel.transform(source, { filename: path, sourceType: 'module', presets: presets }).code
      } catch (e: any) {
        var loc = e.loc || {}
        problem(path, loc.line || 1, (loc.column || 0) + 1, String(e.message || e).split('\n')[0].replace(/^[^:]*:\s*/, ''))
        return null
      }
    }
    // Angular: templateUrl / styleUrl(s) are inlined, since there is no dev server to fetch them from
    var inlined = source.replace(/templateUrl\s*:\s*(['"`])([^'"`]+)\1/g, function (m: string, _q: string, url: string) {
      var f = resolveFile(path, url, [''])
      if (f == null) { problem(path, lineOf(source, url), 1, 'Template not found: ' + url); return m }
      return 'template: ' + JSON.stringify(FILES[f])
    }).replace(/styleUrls?\s*:\s*(\[[^\]]*\]|(['"`])[^'"`]+\2)/g, function (_m: string, value: string) {
      var urls = value.match(/['"`][^'"`]+['"`]/g) || []
      return 'styles: ' + JSON.stringify(urls.map(function (u) {
        var f = resolveFile(path, u.slice(1, -1), [''])
        if (f == null) { problem(path, lineOf(source, u.slice(1, -1)), 1, 'Stylesheet not found: ' + u.slice(1, -1)); return '' }
        return FILES[f]
      }))
    })
    var out = ts.transpileModule(inlined, {
      fileName: path, reportDiagnostics: true,
      compilerOptions: {
        module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020, experimentalDecorators: true,
        emitDecoratorMetadata: true, useDefineForClassFields: false, importHelpers: false, jsx: ts.JsxEmit.Preserve,
      },
    })
    var ok = true
    ;(out.diagnostics || []).forEach(function (d: any) {
      if (d.category !== ts.DiagnosticCategory.Error) return
      var lc = d.file && d.start != null ? d.file.getLineAndCharacterOfPosition(d.start) : { line: 0, character: 0 }
      problem(path, lc.line + 1, lc.character + 1, ts.flattenDiagnosticMessageText(d.messageText, ' '))
      ok = false
    })
    return ok ? out.outputText : null
  }

  Object.keys(FILES).forEach(function (path) {
    var source = FILES[path]
    if (/\.css$/.test(path)) {
      imports[key(path)] = dataUrl('var s=document.createElement("style");s.setAttribute("data-file",' + JSON.stringify(path) + ');s.textContent=' + JSON.stringify(source) + ';document.head.appendChild(s);')
      return
    }
    if (/\.json$/.test(path)) {
      try {
        // default export, plus each top-level key by name: import { name } from './app.json'
        var data = JSON.parse(source)
        var named = data && typeof data === 'object' && !Array.isArray(data)
          ? Object.keys(data).filter(function (k) { return /^[A-Za-z_$][\w$]*$/.test(k) && k !== 'default' })
            .map(function (k) { return 'export var ' + k + ' = __json[' + JSON.stringify(k) + '];' }).join('\n')
          : ''
        imports[key(path)] = dataUrl('var __json = ' + JSON.stringify(data) + ';\nexport default __json;\n' + named)
      } catch (e) { /* only an error if imported */ }
      return
    }
    var code = /\.(jsx?|tsx?)$/.test(path) && !/\.(d|spec|test)\.tsx?$/.test(path) ? compile(path, source) : null
    if (code == null) return
    code = code.replace(/(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"]+)\2/g, function (m: string, pre: string, q: string, spec: string) {
      if (/^(https?:|data:)/.test(spec)) return m
      if (/^[./]/.test(spec)) {
        var f = resolveFile(path, spec, EXTS)
        var image = /\.(png|jpe?g|gif|webp|svg|ico|bmp|avif)$/i.test(spec)
        if (f == null) {
          problem(path, lineOf(source, spec), 1, image ? 'Image not found: ' + spec + '. Upload it to the workspace first.' : 'Cannot find "' + spec + '"')
          return m
        }
        // import logo from './logo.png' → the image's data URL
        if (image) imports[key(f)] = dataUrl('export default ' + JSON.stringify(FILES[f]) + ';')
        return pre + q + key(f) + q
      }
      addPackage(spec, path, source)
      return m
    })
    imports[key(path)] = dataUrl(code + '\n//# sourceURL=' + path)
  })

  if (failed) { showError('Failed to compile', 'Fix the errors listed in Problems.'); return }
  if (!imports[key(ENTRY)]) { showError('Preview could not start', 'Entry file "' + ENTRY + '" not found. Choose it under Entry in the Workspace panel.'); return }

  w.__wsFail = function (e: any) {
    var text = String((e && (e.message || e)) || 'Unknown error')
    showError(/Failed to fetch|Failed to resolve|error loading dynamically imported module|Importing a module script failed/i.test(text) ? 'Could not load a module' : 'Runtime error', text)
    console.error(text)
  }
  var map = document.createElement('script')
  map.type = 'importmap'
  map.textContent = JSON.stringify({ imports: imports })
  document.head.appendChild(map)
  var chain = CFG.preload.concat([key(ENTRY)]).map(function (spec) { return 'function(){return import(' + JSON.stringify(spec) + ')}' })
  var boot = document.createElement('script')
  boot.type = 'module'
  // React Native: an entry that only exports a component (App.js) is mounted as the app
  var mount = CFG.autoMount
    ? ".then(function(m){if(!window.__rnStarted&&m&&m.default)return import('react-native').then(function(RN){RN.AppRegistry.registerComponent('main',function(){return m.default})})})"
    : ''
  boot.textContent = 'Promise.resolve()' + chain.map(function (f) { return '.then(' + f + ')' }).join('') + mount + '.catch(function(e){window.__wsFail(e)})'
  document.body.appendChild(boot)
}

const DEFAULT_HTML: Record<PreviewMode, string> = {
  reactnative: '<!DOCTYPE html>\n<html>\n<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />' +
    '<style>html,body{height:100%;margin:0}body{font-family:Roboto,system-ui,sans-serif;background:#fff;overflow:hidden}' +
    '#root{display:flex;flex-direction:column;height:100%}::-webkit-scrollbar{width:0;height:0}</style></head>\n<body><div id="root"></div></body>\n</html>',
  react: '<!DOCTYPE html>\n<html>\n<head><meta charset="UTF-8" /></head>\n<body><div id="root"></div></body>\n</html>',
  angular: '<!doctype html>\n<html>\n<head><meta charset="utf-8" /></head>\n<body><app-root></app-root></body>\n</html>',
}

export const buildModulePreview = (mode: PreviewMode, files: ProjectFile[], htmlPath: string, entry: string) => {
  const byPath = prepareFiles(files)
  const deps = readDependencies(files)
  const versions: Record<string, string> = {}
  Object.entries(deps || {}).forEach(([name, range]) => { versions[name] = exactVersion(range) })
  const cfg: RuntimeConfig = { ...(mode === 'react' ? reactConfig(versions) : mode === 'reactnative' ? reactNativeConfig(versions) : angularConfig()), deps: versions, depsError: deps === null }

  const sources: Record<string, string> = {}
  byPath.forEach((content, path) => { if (/\.(jsx?|tsx?|css|json|html)$/i.test(path) || isAssetPath(path)) sources[path] = content })

  // React Native has no HTML page of its own
  let page = (mode === 'reactnative' ? undefined : byPath.get(htmlPath)) ?? DEFAULT_HTML[mode]
  // The Vite-style <script type="module" src="/src/main.jsx"> is replaced by the live compiler
  page = page.replace(/<script\b[^>]*\bsrc=["'][^"']*\.(jsx|tsx|ts)["'][^>]*><\/script>/gi, '')
  let html = inlineAssets(page, htmlPath, byPath)
  // Angular's global stylesheet, as angular.json would add it
  const globalCss = byPath.get('src/styles.css')
  if (mode === 'angular' && globalCss != null && !/<link\b[^>]*styles\.css/i.test(page)) {
    html = HEAD_RE.test(html) ? html.replace(HEAD_RE, m => `${m}<style>${globalCss.replace(/<\/style/gi, '<\\/style')}</style>`) : `<style>${globalCss}</style>${html}`
  }
  const tail = `${COMPILERS[cfg.mode].map(src => `<script src="${src}" crossorigin></script>`).join('\n')}
<script>(${modulePreviewRuntime.toString()})(${json(sources)}, ${json(entry)}, ${json(cfg)});</script>`
  return withBridge(/<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${tail}</body>`) : html + tail)
}
