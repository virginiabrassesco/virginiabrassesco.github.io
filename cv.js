/* Las páginas de detalle se arman leyendo README.md.
   Para actualizar el CV alcanza con editar README.md. */
(function () {
  'use strict';

  var PAGINAS = {
    1: { url: 'docencia.html', nombre: 'Docencia' },
    2: { url: 'extension.html', nombre: 'Charlas y divulgación' },
    3: { url: 'investigacion.html', nombre: 'Investigación' },
    4: { url: 'trayectoria.html', nombre: 'Trayectoria' },
    5: { url: 'trayectoria.html', nombre: 'Trayectoria' },
    6: { url: 'trayectoria.html', nombre: 'Trayectoria' },
    7: { url: 'trayectoria.html', nombre: 'Trayectoria' },
    8: { url: 'trayectoria.html', nombre: 'Trayectoria' }
  };
  var RESPALDO = 'https://raw.githubusercontent.com/virginiabrassesco/virginiabrassesco.github.io/main/README.md';

  /* ---------- Leer README.md ---------- */
  function pedir(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    });
  }
  function leerCV() {
    return pedir('README.md').catch(function () { return pedir(RESPALDO); });
  }

  /* ---------- Markdown a HTML (solo lo que usa el CV) ---------- */
  function escapar(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function enLinea(s) {
    return escapar(s.replace(/"([^"]+)"/g, '“$1”'))
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+|mailto:[^)\s]+)\)/g, '<a href="$2">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
  }
  function celdas(l) {
    return l.trim().replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); });
  }
  function aHTML(lineas) {
    var out = [], i = 0, m;
    while (i < lineas.length) {
      var l = lineas[i];
      if (!l.trim() || /^---+\s*$/.test(l)) { i++; continue; }
      if ((m = l.match(/^(#{2,4})\s+(.*)/))) {
        var n = m[1].length;
        out.push('<h' + n + '>' + enLinea(m[2].replace(/^\d+\.\s*/, '')) + '</h' + n + '>');
        i++; continue;
      }
      if (/^\s*\|/.test(l)) {
        var filas = [];
        while (i < lineas.length && /^\s*\|/.test(lineas[i])) filas.push(celdas(lineas[i++]));
        var cab = filas[0];
        out.push('<table><thead><tr>' + cab.map(function (c) { return '<th scope="col">' + enLinea(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          filas.slice(2).map(function (f) {
            return '<tr class="item">' + f.map(function (c, k) { return '<td data-col="' + escapar(cab[k] || '') + '">' + enLinea(c) + '</td>'; }).join('') + '</tr>';
          }).join('') + '</tbody></table>');
        continue;
      }
      if (/^- /.test(l)) {
        var lis = [];
        while (i < lineas.length && /^(- |\s+- |\S)/.test(lineas[i]) && !/^(#|\||---|\*\*)/.test(lineas[i])) {
          var x = lineas[i];
          if (/^- /.test(x)) lis.push({ t: enLinea(x.slice(2)), sub: [] });
          else if (/^\s+- /.test(x)) lis[lis.length - 1].sub.push(enLinea(x.replace(/^\s+- /, '')));
          else lis[lis.length - 1].t += '<br>' + enLinea(x);
          i++;
        }
        out.push('<ul>' + lis.map(function (o) {
          return '<li class="item">' + o.t + (o.sub.length ? '<ul>' + o.sub.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ul>' : '') + '</li>';
        }).join('') + '</ul>');
        continue;
      }
      var par = [];
      while (i < lineas.length && lineas[i].trim() && !/^(#|- |\||---)/.test(lineas[i])) par.push(enLinea(lineas[i++].trim()));
      out.push('<p>' + par.join('<br>') + '</p>');
    }
    return out.join('\n');
  }

  /* Devuelve { 1: [líneas], 2: [líneas], ... } según los títulos "## 1. ..." */
  function secciones(md) {
    var r = {}, n = null;
    md.replace(/\r/g, '').split('\n').forEach(function (l) {
      var m = l.match(/^##\s+(\d+)\./);
      if (m) { n = +m[1]; r[n] = []; } else if (/^## /.test(l)) { n = null; }
      if (/^\*\*María Virginia Brassesco\*\*/.test(l)) n = null;
      if (n) r[n].push(l);
    });
    return r;
  }

  /* ---------- Años y búsqueda ---------- */
  function normal(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function anios(texto) {
    var r = {}, m, hoy = new Date().getFullYear();
    var t = texto.replace(/\bpresente\b/g, String(hoy));
    var rango = /((?:19|20)\d\d)(?:\s*[–-]\s*(?:[^\d\s]+\s+)?(?:[12]C)?((?:19|20)\d\d))?/g;
    while ((m = rango.exec(t))) {
      var a = +m[1], b = m[2] ? +m[2] : a;
      if (b < a || b > hoy + 1) b = a;
      for (var y = a; y <= b; y++) r[y] = true;
    }
    return Object.keys(r).map(Number);
  }
  /* Año de cada ítem: el del título "#### 2024" si lo hay; si no, el del comienzo del texto. */
  function fechar(cont) {
    var anioTitulo = null;
    cont.querySelectorAll('h2, h3, h4, .item').forEach(function (e) {
      if (e.tagName === 'H4') { anioTitulo = /^\d{4}$/.test(e.textContent.trim()) ? +e.textContent : null; return; }
      if (e.tagName[0] === 'H') { anioTitulo = null; return; }
      var s;
      if (anioTitulo) s = [anioTitulo];
      else if (e.tagName === 'TR') s = anios(e.cells[0].textContent);
      else {
        var f = e.querySelector('strong');
        s = f && e.firstChild === f ? anios(f.textContent) : anios((e.textContent.match(/\((?:[^()]*?)(?:19|20)\d\d[^()]*\)/) || [''])[0]);
      }
      e.dataset.anios = s.join(' ');
    });
  }

  /* ---------- Videos: se cargan recién al tocar el botón ---------- */
  function videos(cont) {
    cont.querySelectorAll('a[href*="youtube.com/watch"], a[href*="youtu.be/"]').forEach(function (a) {
      var m = a.href.match(/(?:v=|youtu\.be\/)([\w-]{11})/);
      if (!m) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ver-video'; b.textContent = 'Ver acá';
      b.setAttribute('aria-expanded', 'false');
      b.setAttribute('aria-label', 'Ver acá: ' + a.textContent);
      a.after(' ', b);
      b.addEventListener('click', function () {
        var item = b.closest('.item'), v = item.querySelector('.video[data-id="' + m[1] + '"]');
        if (v) { v.remove(); b.textContent = 'Ver acá'; b.setAttribute('aria-expanded', 'false'); return; }
        v = document.createElement('div'); v.className = 'video'; v.dataset.id = m[1];
        var f = document.createElement('iframe');
        f.src = 'https://www.youtube-nocookie.com/embed/' + m[1];
        f.title = a.textContent; f.allowFullscreen = true;
        f.allow = 'encrypted-media; picture-in-picture; fullscreen';
        f.referrerPolicy = 'strict-origin-when-cross-origin';
        v.appendChild(f); item.appendChild(v);
        b.textContent = 'Cerrar video'; b.setAttribute('aria-expanded', 'true');
      });
    });
  }

  /* ---------- Página de detalle ---------- */
  function detalle(cont, md) {
    var sec = secciones(md);
    var pedidas = cont.dataset.secciones.split(',').map(Number);
    cont.innerHTML = pedidas.map(function (n) { return sec[n] ? '<section>' + aHTML(sec[n]) + '</section>' : ''; }).join('');
    /* Con una sola sección, el título ya está arriba */
    if (pedidas.length === 1) { var h = cont.querySelector('h2'); if (h) h.remove(); }
    fechar(cont); videos(cont); indice(cont, pedidas.length > 1); filtros(cont);
  }

  function indice(cont, varias) {
    var nav = document.getElementById('indice');
    if (!nav) return;
    var hs = cont.querySelectorAll(varias ? 'h2' : 'h3');
    if (hs.length < 2) { nav.hidden = true; return; }
    hs.forEach(function (h, i) {
      h.id = 's' + (i + 1);
      var a = document.createElement('a'); a.href = '#' + h.id; a.textContent = h.textContent;
      nav.appendChild(a);
    });
  }

  function filtros(cont) {
    var caja = document.getElementById('filtros');
    if (!caja) return;
    var q = caja.querySelector('input[type=search]'), y = caja.querySelector('select'),
        link = caja.querySelector('input[type=checkbox]'), estado = caja.querySelector('[role=status]');
    var items = [].slice.call(cont.querySelectorAll('.item'));
    var todos = {};
    items.forEach(function (e) {
      e.dataset.texto = normal(e.textContent);
      e.dataset.anios.split(' ').forEach(function (a) { if (a) todos[a] = 1; });
    });
    Object.keys(todos).sort().reverse().forEach(function (a) { y.add(new Option(a, a)); });

    function aplicar() {
      var palabras = normal(q.value).split(/\s+/).filter(Boolean);
      var activo = palabras.length || y.value || link.checked, n = 0;
      items.forEach(function (e) {
        var ok = palabras.every(function (p) { return e.dataset.texto.indexOf(p) >= 0; }) &&
          (!y.value || e.dataset.anios.split(' ').indexOf(y.value) >= 0) &&
          (!link.checked || e.querySelector('a'));
        e.hidden = !ok; if (ok) n++;
      });
      /* Esconder títulos, listas y párrafos que quedaron sin resultados */
      cont.querySelectorAll('section').forEach(function (s) {
        var hijos = [].slice.call(s.children);
        hijos.forEach(function (h) {
          if (/^(UL|TABLE)$/.test(h.tagName)) h.hidden = !h.querySelector('.item:not([hidden])');
        });
        hijos.forEach(function (h, i) {
          var nivel = /^H\d$/.test(h.tagName) ? +h.tagName[1] : h.tagName === 'P' ? 9 : 0;
          if (!nivel) return;
          if (!activo) { h.hidden = false; return; }
          var hay = false;
          for (var k = i + 1; k < hijos.length; k++) {
            var o = hijos[k], no = /^H\d$/.test(o.tagName) ? +o.tagName[1] : o.tagName === 'P' ? 9 : 0;
            if (no && no <= nivel) break;
            if (!no && !o.hidden) { hay = true; break; }
          }
          h.hidden = !hay;
        });
        s.hidden = !!activo && !s.querySelector('.item:not([hidden])');
      });
      estado.textContent = !activo ? '' : n ? n + ' de ' + items.length + ' antecedentes' : 'No hay resultados. Probá con otra palabra u otro año.';
      caja.querySelector('button').hidden = !activo;
    }
    q.addEventListener('input', aplicar); y.addEventListener('change', aplicar); link.addEventListener('change', aplicar);
    caja.addEventListener('submit', function (e) { e.preventDefault(); });
    caja.querySelector('button').addEventListener('click', function () { q.value = ''; y.value = ''; link.checked = false; aplicar(); q.focus(); });
    var p = new URLSearchParams(location.search).get('q');
    if (p) q.value = p;
    caja.hidden = false; aplicar();
  }

  /* ---------- Portada ---------- */
  function niveles() {
    var g = document.getElementById('niveles');
    if (!g) return;
    function mostrar() {
      var v = g.querySelector('input:checked').value;
      document.querySelectorAll('[data-nivel]').forEach(function (e) { e.hidden = e.dataset.nivel !== v; });
    }
    g.addEventListener('change', mostrar); g.hidden = false; mostrar();
  }

  function portada(md) {
    var sec = secciones(md), todo = [];
    Object.keys(PAGINAS).forEach(function (n) {
      if (!sec[n]) return;
      var d = document.createElement('div'); d.innerHTML = aHTML(sec[n]); fechar(d);
      d.querySelectorAll('.item').forEach(function (e) { todo.push({ e: e, n: +n, t: normal(e.textContent) }); });
    });

    /* Lo más reciente: publicaciones y charlas del último año cargado */
    var rec = document.getElementById('recientes');
    var cand = todo.filter(function (o) { return (o.n === 2 || o.n === 3) && o.e.tagName === 'LI' && /^\d{4}$/.test(o.e.dataset.anios); });
    var max = Math.max.apply(null, cand.map(function (o) { return +o.e.dataset.anios; }));
    /* Primero lo publicado, después charlas y al final lo que está en revisión */
    function peso(o) { return /en revision/.test(o.t) ? 3 : o.n === 3 ? 1 : 2; }
    var ul = document.createElement('ul');
    cand.filter(function (o) { return +o.e.dataset.anios === max; })
      .sort(function (a, b) { return peso(a) - peso(b); })
      .forEach(function (o) {
        var li = document.createElement('li');
        li.innerHTML = o.e.innerHTML.replace(/^<strong>\d{4}<\/strong>\s*–\s*/, '');
        ul.appendChild(li);
      });
    if (ul.children.length) {
      document.getElementById('titulo-recientes').textContent = 'En ' + max;
      rec.appendChild(ul); rec.parentNode.hidden = false;
      var extra = ul.children.length - 5;
      if (extra > 0) {
        ul.classList.add('corta');
        var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Mostrar ' + extra + ' más';
        b.setAttribute('aria-expanded', 'false');
        b.addEventListener('click', function () {
          var corta = ul.classList.toggle('corta');
          b.textContent = corta ? 'Mostrar ' + extra + ' más' : 'Mostrar menos';
          b.setAttribute('aria-expanded', String(!corta));
        });
        rec.appendChild(b);
      }
    }

    /* Buscador de todo el CV */
    var f = document.getElementById('buscar'), q = f.querySelector('input'), res = document.getElementById('resultados'), est = f.querySelector('[role=status]');
    f.hidden = false;
    f.addEventListener('submit', function (e) { e.preventDefault(); });
    q.addEventListener('input', function () {
      var ps = normal(q.value).split(/\s+/).filter(Boolean);
      res.innerHTML = '';
      if (normal(q.value).trim().length < 2) { est.textContent = ''; return; }
      var hay = todo.filter(function (o) { return ps.every(function (p) { return o.t.indexOf(p) >= 0; }); });
      est.textContent = hay.length ? hay.length + (hay.length === 1 ? ' resultado' : ' resultados') : 'No hay resultados. Probá con otra palabra.';
      var porPag = {};
      hay.forEach(function (o) { var p = PAGINAS[o.n]; (porPag[p.url] = porPag[p.url] || { p: p, l: [] }).l.push(o); });
      Object.keys(porPag).forEach(function (u) {
        var g = porPag[u], h = document.createElement('h3'), a = document.createElement('a'), l = document.createElement('ul');
        a.href = u + '?q=' + encodeURIComponent(q.value.trim()); a.textContent = g.p.nombre + ' (' + g.l.length + ')';
        h.appendChild(a); res.appendChild(h);
        g.l.slice(0, 4).forEach(function (o) {
          var li = document.createElement('li');
          li.innerHTML = o.e.tagName === 'TR' ? [].map.call(o.e.cells, function (c) { return c.innerHTML; }).join(', ') : o.e.innerHTML;
          l.appendChild(li);
        });
        res.appendChild(l);
      });
    });
  }

  /* ---------- Inicio ---------- */
  niveles();
  var imp = document.getElementById('imprimir');
  if (imp) imp.addEventListener('click', function () { window.print(); });
  var cont = document.getElementById('contenido'), esPortada = document.getElementById('recientes');
  if (cont || esPortada) {
    leerCV().then(function (md) { if (cont) detalle(cont, md); else portada(md); }).catch(function (e) {
      console.error(e);
      if (cont) cont.innerHTML = '<p>No se pudo cargar esta sección. El CV completo está en <a href="https://github.com/virginiabrassesco/virginiabrassesco.github.io#readme">GitHub</a>.</p>';
    });
  }
})();
