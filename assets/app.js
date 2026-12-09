/* ==========================================================================
   Petry's Tech — interações
   ========================================================================== */

(function () {
  'use strict';

  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reducedMotion = motionQuery.matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ------------------------------------------------------------------
     1. Navegação — estado de scroll e menu móvel
     ------------------------------------------------------------------ */

  var nav = document.querySelector('[data-nav]');
  var navToggle = document.querySelector('[data-nav-toggle]');
  var navLinks = document.getElementById('nav-links');

  if (nav) {
    var syncNav = function () {
      nav.classList.toggle('is-scrolled', window.scrollY > 16);
    };
    syncNav();
    window.addEventListener('scroll', syncNav, { passive: true });
  }

  if (navToggle && navLinks) {
    var setNavOpen = function (open) {
      nav.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', String(open));
      var label = navToggle.querySelector('.sr-only');
      if (label) label.textContent = open ? 'Fechar menu' : 'Abrir menu';
    };

    navToggle.addEventListener('click', function () {
      setNavOpen(navToggle.getAttribute('aria-expanded') !== 'true');
    });

    navLinks.addEventListener('click', function (event) {
      if (event.target.closest('a')) setNavOpen(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        setNavOpen(false);
        navToggle.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 960) setNavOpen(false);
    });
  }

  /* ------------------------------------------------------------------
     2. Rig 3D — inclinação conforme o mouse
     ------------------------------------------------------------------ */

  var rig = document.querySelector('[data-rig]');
  var rigScene = document.querySelector('[data-rig-scene]');
  var rigReadout = document.querySelector('[data-rig-readout]');

  if (rig && rigScene && finePointer && !reducedMotion) {
    var layers = Array.prototype.slice.call(rig.querySelectorAll('[data-depth]'));
    var target = { x: 0, y: 0 };
    var current = { x: 0, y: 0 };
    var running = false;

    var MAX_TILT = 13;
    var MAX_SHIFT = 26;

    var apply = function () {
      current.x += (target.x - current.x) * 0.075;
      current.y += (target.y - current.y) * 0.075;

      var rx = -current.y * MAX_TILT;
      var ry = current.x * MAX_TILT;

      rigScene.style.setProperty('--rx', rx.toFixed(3) + 'deg');
      rigScene.style.setProperty('--ry', ry.toFixed(3) + 'deg');

      layers.forEach(function (layer) {
        var depth = parseFloat(layer.getAttribute('data-depth')) || 0;
        layer.style.setProperty('--dx', (current.x * MAX_SHIFT * depth).toFixed(2) + 'px');
        layer.style.setProperty('--dy', (current.y * MAX_SHIFT * depth).toFixed(2) + 'px');
      });

      if (rigReadout) {
        rigReadout.textContent =
          rx.toFixed(1) + '° / ' + ry.toFixed(1) + '°';
      }

      /* a telemetria segue o objeto enquanto o rig inclina */
      if (typeof updateTelemetry === 'function') updateTelemetry();

      var settled =
        Math.abs(target.x - current.x) < 0.0015 &&
        Math.abs(target.y - current.y) < 0.0015;

      if (settled) {
        running = false;
        rigScene.classList.remove('is-live');
        return;
      }
      window.requestAnimationFrame(apply);
    };

    var start = function () {
      if (!running) {
        running = true;
        rigScene.classList.add('is-live');
        window.requestAnimationFrame(apply);
      }
    };

    var onMove = function (event) {
      var rect = rig.getBoundingClientRect();
      var px = (event.clientX - rect.left) / rect.width - 0.5;
      var py = (event.clientY - rect.top) / rect.height - 0.5;
      target.x = Math.max(-0.5, Math.min(0.5, px)) * 2;
      target.y = Math.max(-0.5, Math.min(0.5, py)) * 2;
      start();
    };

    var onLeave = function () {
      target.x = 0;
      target.y = 0;
      start();
    };

    rig.addEventListener('mousemove', onMove);
    rig.addEventListener('mouseleave', onLeave);
  }

  /* ------------------------------------------------------------------
     3. Tabs por setor
     ------------------------------------------------------------------ */

  var tabsRoot = document.querySelector('[data-tabs]');

  if (tabsRoot) {
    var tabs = Array.prototype.slice.call(tabsRoot.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(tabsRoot.querySelectorAll('[role="tabpanel"]'));

    var selectTab = function (tab, focus) {
      tabs.forEach(function (item) {
        var active = item === tab;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-selected', String(active));
        item.tabIndex = active ? 0 : -1;
      });

      panels.forEach(function (panel) {
        var active = panel.getAttribute('data-panel') === tab.getAttribute('data-tab');
        panel.hidden = !active;
        panel.classList.toggle('is-active', active);

        if (active) {
          // O painel entra por clip-path e dissolução — reiniciado a cada troca
          panel.classList.remove('is-entering');
          void panel.offsetWidth;
          panel.classList.add('is-entering');
        }
      });

      if (focus) tab.focus();
    };

    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () {
        selectTab(tab, false);
      });

      tab.addEventListener('keydown', function (event) {
        var next = null;

        switch (event.key) {
          case 'ArrowRight':
          case 'ArrowDown':
            next = tabs[(index + 1) % tabs.length];
            break;
          case 'ArrowLeft':
          case 'ArrowUp':
            next = tabs[(index - 1 + tabs.length) % tabs.length];
            break;
          case 'Home':
            next = tabs[0];
            break;
          case 'End':
            next = tabs[tabs.length - 1];
            break;
          default:
            return;
        }

        event.preventDefault();
        selectTab(next, true);
      });
    });
  }

  /* ------------------------------------------------------------------
     4. Dicas expansíveis
     ------------------------------------------------------------------ */

  var tipsRoot = document.querySelector('[data-tips]');

  if (tipsRoot) {
    var tips = Array.prototype.slice.call(tipsRoot.querySelectorAll('.tip'));

    tips.forEach(function (tip) {
      var head = tip.querySelector('.tip__head');
      if (!head) return;

      head.addEventListener('click', function () {
        var open = head.getAttribute('aria-expanded') === 'true';

        head.setAttribute('aria-expanded', String(!open));
        tip.classList.toggle('is-open', !open);
      });
    });
  }

  /* ------------------------------------------------------------------
     5. Estatísticas — contagem ao entrar na viewport
     ------------------------------------------------------------------ */

  var counters = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));

  var runCounter = function (el) {
    var target = parseInt(el.getAttribute('data-target'), 10) || 0;
    var suffix = el.getAttribute('data-suffix') || '';
    var duration = 1400;

    if (reducedMotion || target === 0) {
      el.textContent = String(target) + suffix;
      return;
    }

    var startTime = null;

    var step = function (timestamp) {
      if (startTime === null) startTime = timestamp;
      var progress = Math.min((timestamp - startTime) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);

      el.textContent = String(Math.round(target * eased)) + suffix;

      if (progress < 1) window.requestAnimationFrame(step);
    };

    window.requestAnimationFrame(step);
  };

  if (counters.length) {
    if ('IntersectionObserver' in window) {
      var counterObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          runCounter(entry.target);
          counterObserver.unobserve(entry.target);
        });
      }, { threshold: 0.4 });

      counters.forEach(function (el) { counterObserver.observe(el); });
    } else {
      counters.forEach(runCounter);
    }
  }

  /* ------------------------------------------------------------------
     6. Newsletter
     ------------------------------------------------------------------ */

  var newsForm = document.querySelector('[data-newsletter]');

  if (newsForm) {
    var newsInput = newsForm.querySelector('.news__input');
    var newsMsg = newsForm.querySelector('[data-news-msg]');

    newsForm.addEventListener('submit', function (event) {
      event.preventDefault();

      var value = (newsInput.value || '').trim();
      var valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

      if (!valid) {
        newsInput.classList.add('is-invalid');
        newsMsg.textContent = 'Indique um e-mail válido para subscrever.';
        newsMsg.classList.remove('is-ok');
        newsMsg.classList.add('is-error');
        newsInput.focus();
        return;
      }

      newsInput.classList.remove('is-invalid');
      newsMsg.textContent = 'Obrigado! A próxima edição chega ao seu e-mail.';
      newsMsg.classList.remove('is-error');
      newsMsg.classList.add('is-ok');
      newsForm.reset();
    });

    newsInput.addEventListener('input', function () {
      newsInput.classList.remove('is-invalid');
    });
  }

  /* ------------------------------------------------------------------
     7. Ano no rodapé
     ------------------------------------------------------------------ */

  Array.prototype.slice.call(document.querySelectorAll('[data-year]')).forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  /* ------------------------------------------------------------------
     8. Redes sociais ainda sem link definido
     ------------------------------------------------------------------ */

  Array.prototype.slice.call(document.querySelectorAll('[data-social]')).forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      link.setAttribute('aria-disabled', 'true');
      link.title = 'Link oficial a ser adicionado';
    });
  });

  /* ------------------------------------------------------------------
     9. Gestos — progresso atrelado ao scroll
     ------------------------------------------------------------------
     O arrakis não faz fades de entrada: o conteúdo é desenhado pelo
     progresso do scroll, e volta atrás quando se sobe. Tudo aqui segue
     essa lógica — nada de "uma vez e pronto".
     ------------------------------------------------------------------ */

  var root = document.documentElement;

  var clamp = function (value, min, max) {
    if (value < min) return min;
    if (value > max) return max;
    return value;
  };

  var easeOutCubic = function (value) {
    var v = clamp(value, 0, 1);
    return 1 - Math.pow(1 - v, 3);
  };

  if (reducedMotion) root.classList.remove('motion-ready');

  /* 9.1 Títulos — cada palavra tem a sua janela de progresso ---------- */

  var headings = [];

  var splitWords = function (el) {
    var text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) return null;

    /* O nome acessível continua sendo o texto inteiro */
    el.setAttribute('aria-label', text);

    var hosts = [];
    var lines = el.querySelectorAll('.hero__title-line');

    if (lines.length) {
      Array.prototype.forEach.call(lines, function (line) {
        line.setAttribute('aria-hidden', 'true');
        hosts.push(line);
      });
    } else {
      var holder = document.createElement('span');
      holder.setAttribute('aria-hidden', 'true');
      while (el.firstChild) holder.appendChild(el.firstChild);
      el.appendChild(holder);
      hosts.push(holder);
    }

    var words = [];

    hosts.forEach(function (host) {
      var chunk = (host.textContent || '').replace(/\s+/g, ' ').trim();
      host.textContent = '';
      if (!chunk) return;

      var parts = chunk.split(' ');

      parts.forEach(function (word, index) {
        var span = document.createElement('span');
        span.className = 'w';
        span.textContent = word;
        host.appendChild(span);
        words.push(span);
        if (index < parts.length - 1) host.appendChild(document.createTextNode(' '));
      });
    });

    return words;
  };

  var heroTitle = document.querySelector('.hero__title');

  if (heroTitle) {
    var heroWords = splitWords(heroTitle);

    if (heroWords) {
      heroWords.forEach(function (word, index) {
        word.style.setProperty('--wd', (0.12 + index * 0.05).toFixed(2) + 's');
      });
    }
  }

  ['.section__title', '.cta__title'].forEach(function (selector) {
    Array.prototype.slice.call(document.querySelectorAll(selector)).forEach(function (el) {
      var words = splitWords(el);
      if (words) headings.push({ el: el, words: words });
    });
  });

  var updateHeadings = function () {
    if (!headings.length || motionQuery.matches) return;

    var vh = window.innerHeight;

    headings.forEach(function (item) {
      var rect = item.el.getBoundingClientRect();
      var progress = clamp((vh * 0.95 - rect.top) / (vh * 0.5), 0, 1);
      var total = item.words.length;

      item.words.forEach(function (word, index) {
        var from = (index / total) * 0.7;
        var to = from + 0.3;
        var t = clamp((progress - from) / (to - from), 0, 1);

        if (t >= 0.995) {
          if (word.lit !== true) {
            word.lit = true;
            word.style.opacity = '1';
            word.style.transform = 'none';
            word.style.filter = '';
          }
          return;
        }

        word.lit = false;
        word.style.opacity = t.toFixed(3);
        word.style.transform = 'translate3d(0,' + ((1 - t) * 0.5).toFixed(3) + 'em,0)';
        word.style.filter = 'blur(' + ((1 - t) * 8).toFixed(2) + 'px)';
      });
    });
  };

  /* 9.2 Blocos — revelados pelo progresso ----------------------------- */

  var scrubTargets = [];

  var registerScrub = function (el, options) {
    if (!el) return;

    var cfg = options || {};

    el.setAttribute('data-scrub', '');
    el.style.setProperty('--sy', cfg.y || '1.25rem');
    el.style.setProperty('--sb', (cfg.blur == null ? 6 : cfg.blur) + 'px');

    scrubTargets.push({
      el: el,
      type: cfg.type || 'sub',
      delay: cfg.delay || 0,
      settled: false,
      last: -1
    });
  };

  var scrubGroups = [
    { sel: '.section__index', type: 'open', y: '0.75rem', blur: 5, step: 0 },
    { sel: '.section__lead', type: 'sub', y: '1.5rem', blur: 8, step: 0 },
    { sel: '.why__intro > *', type: 'sub', y: '1.4rem', blur: 7, step: 0.045 },
    { sel: '.why__grid > .friction', type: 'sub', y: '1.25rem', blur: 6, step: 0.055 },
    { sel: '.solutions > .solution', type: 'sub', y: '1.35rem', blur: 7, step: 0.06 },
    { sel: '.stats > .stat', type: 'sub', y: '1.25rem', blur: 6, step: 0.05 },
    { sel: '.benefits > .benefit', type: 'sub', y: '1.25rem', blur: 6, step: 0.04 },
    { sel: '.steps > .step', type: 'sub', y: '1.3rem', blur: 6, step: 0.06 },
    { sel: '.tips > .tip', type: 'sub', y: '1.15rem', blur: 5, step: 0.03 },
    { sel: '.faq > .faq__item', type: 'sub', y: '1.1rem', blur: 5, step: 0.025 }
  ];

  scrubGroups.forEach(function (group) {
    Array.prototype.slice.call(document.querySelectorAll(group.sel)).forEach(function (el, index) {
      registerScrub(el, {
        type: group.type,
        y: group.y,
        blur: group.blur,
        delay: group.step * index
      });
    });
  });

  var updateScrub = function () {
    if (!scrubTargets.length || motionQuery.matches) return;

    var vh = window.innerHeight;

    scrubTargets.forEach(function (target) {
      var rect = target.el.getBoundingClientRect();
      var span = vh * 0.45 + rect.height / 2;
      var progress = clamp((vh - rect.top) / span, 0, 1);

      if (target.delay > 0) {
        progress = clamp((progress - target.delay) / (1 - target.delay), 0, 1);
      }

      var value = target.type === 'open'
        ? easeOutCubic(progress / 0.7)
        : easeOutCubic((progress - 0.18) / 0.62);

      if (value >= 0.995) {
        if (!target.settled) {
          target.settled = true;
          target.el.classList.add('is-settled');
        }
        if (target.last !== 1) {
          target.last = 1;
          target.el.style.setProperty('--r', '1');
        }
        return;
      }

      if (target.settled) {
        target.settled = false;
        target.el.classList.remove('is-settled');
      }

      if (Math.abs(value - target.last) < 0.002) return;

      target.last = value;
      target.el.style.setProperty('--r', value.toFixed(4));
    });
  };

  /* 9.3 Telemetria — linhas tracejadas que seguem o objeto ------------- */

  var teleSvg = document.querySelector('[data-tele]');
  var teleKeys = ['nfc', 'ar', 'wa'];

  var updateTelemetry = function () {
    if (!teleSvg || !rig) return;

    var rigRect = rig.getBoundingClientRect();
    if (!rigRect.width || !rigRect.height) return;

    var ox = rigRect.left + rig.clientLeft;
    var oy = rigRect.top + rig.clientTop;

    teleKeys.forEach(function (key) {
      var label = rig.querySelector('[data-tele-label="' + key + '"]');
      var target = rig.querySelector('[data-tele-target="' + key + '"]');
      var line = teleSvg.querySelector('[data-tele-line="' + key + '"]');
      var cross = teleSvg.querySelector('[data-tele-cross="' + key + '"]');
      if (!label || !target || !line || !cross) return;

      var lr = label.getBoundingClientRect();
      var tr = target.getBoundingClientRect();

      var x1 = lr.left + lr.width / 2 - ox;
      var y1 = lr.top - oy;
      var x2 = tr.left + tr.width / 2 - ox;
      var y2 = tr.bottom - oy;

      line.setAttribute('d',
        'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) +
        ' L' + x2.toFixed(1) + ' ' + y2.toFixed(1)
      );
      cross.setAttribute('d',
        'M' + (x2 - 5).toFixed(1) + ' ' + y2.toFixed(1) +
        ' L' + (x2 + 5).toFixed(1) + ' ' + y2.toFixed(1) +
        ' M' + x2.toFixed(1) + ' ' + (y2 - 5).toFixed(1) +
        ' L' + x2.toFixed(1) + ' ' + (y2 + 5).toFixed(1)
      );
    });
  };

  /* 9.4 Profundidade do rig atrelada ao scroll ------------------------- */

  var hero = document.querySelector('.hero');
  var depthLayers = rig ? rig.querySelectorAll('[data-depth]') : [];

  var updateDepth = function () {
    if (!hero || !depthLayers.length) return;

    var rect = hero.getBoundingClientRect();
    var progress = clamp(-rect.top / (rect.height * 0.55), 0, 1);

    Array.prototype.forEach.call(depthLayers, function (layer) {
      var depth = parseFloat(layer.getAttribute('data-depth')) || 0;
      layer.style.setProperty('--dz', (-(progress * 46) * depth).toFixed(2) + 'px');
    });
  };

  /* 9.5 Um único ciclo por frame --------------------------------------- */

  var ticking = false;

  var tick = function () {
    ticking = false;
    updateScrub();
    updateHeadings();
    updateDepth();
    updateTelemetry();
  };

  var requestTick = function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(tick);
  };

  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', requestTick);

  /* 9.6 Campo de partículas -------------------------------------------- */

  var fieldCanvas = document.querySelector('[data-field]');

  if (fieldCanvas && fieldCanvas.getContext) {
    var ctx = fieldCanvas.getContext('2d');

    if (ctx) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var fieldW = 0;
      var fieldH = 0;
      var columns = [];
      var SPACING = 32;
      var energy = 0;
      var fieldOn = true;

      var buildField = function () {
        var rect = fieldCanvas.getBoundingClientRect();

        fieldW = Math.max(1, Math.round(rect.width));
        fieldH = Math.max(1, Math.round(rect.height));

        fieldCanvas.width = Math.round(fieldW * dpr);
        fieldCanvas.height = Math.round(fieldH * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        columns = [];
        var count = Math.ceil(fieldW / SPACING);

        for (var x = 0; x < count; x++) {
          var column = { x: x * SPACING + SPACING / 2, dots: [], pulses: [] };

          for (var y = 0; y * SPACING < fieldH + SPACING; y++) {
            column.dots.push(y * SPACING + SPACING / 2);
          }

          column.pulses.push({
            head: -Math.random() * fieldH - 140,
            speed: 1.1 + Math.random() * 1.5,
            len: 130
          });
          column.pulses.push({
            head: Math.random() * fieldH,
            speed: 0.8 + Math.random() * 1.1,
            len: 100
          });

          columns.push(column);
        }
      };

      var paintField = function (dt) {
        ctx.clearRect(0, 0, fieldW, fieldH);

        var boost = 1 + energy * 3.2;
        energy *= 0.88;

        columns.forEach(function (column) {
          column.pulses.forEach(function (pulse) {
            pulse.head += 14 * pulse.speed * boost * dt;
            if (pulse.head > fieldH + 170) pulse.head = -170 - Math.random() * 280;
          });
        });

        /* malha de base — um único traçado */
        ctx.beginPath();
        columns.forEach(function (column) {
          for (var i = 0; i < column.dots.length; i++) {
            ctx.rect(column.x - 0.8, column.dots[i] - 0.8, 1.6, 1.6);
          }
        });
        ctx.fillStyle = 'rgba(198, 222, 255, 0.055)';
        ctx.fill();

        /* pulsos — o ponto acende quando a frente passa por ele */
        columns.forEach(function (column) {
          for (var i = 0; i < column.dots.length; i++) {
            var y = column.dots[i];
            var alpha = 0;

            for (var p = 0; p < column.pulses.length; p++) {
              var pulse = column.pulses[p];
              var distance = Math.abs(y - pulse.head);

              if (distance < pulse.len) {
                var proximity = 1 - distance / pulse.len;
                alpha += 0.46 * proximity * proximity;
              }
            }

            if (alpha <= 0.003) continue;

            ctx.fillStyle = 'rgba(214, 234, 255, ' + alpha.toFixed(3) + ')';
            ctx.fillRect(column.x - 0.9, y - 0.9, 1.8, 1.8);
          }
        });
      };

      var loopField = function (time) {
        var dt = 0.016;

        if (fieldLast) dt = Math.min((time - fieldLast) / 1000, 0.05);
        fieldLast = time;

        if (fieldOn) paintField(dt);

        window.requestAnimationFrame(loopField);
      };

      var fieldLast = 0;

      buildField();

      if (reducedMotion) {
        paintField(0.016);
      } else {
        window.requestAnimationFrame(loopField);
      }

      if ('IntersectionObserver' in window) {
        var fieldObserver = new IntersectionObserver(function (entries) {
          fieldOn = entries[0].isIntersecting;
        }, { threshold: 0 });
        fieldObserver.observe(fieldCanvas);
      }

      var lastScrollY = window.scrollY;

      window.addEventListener('scroll', function () {
        var delta = Math.abs(window.scrollY - lastScrollY);
        lastScrollY = window.scrollY;
        energy = Math.min(energy + delta / 220, 2);
      }, { passive: true });

      window.addEventListener('resize', function () {
        buildField();
        if (reducedMotion) paintField(0.016);
      });
    }
  }

  /* 9.7 Colunas binárias ------------------------------------------------ */

  var bitsNodes = Array.prototype.slice.call(document.querySelectorAll('[data-bits]'));

  var buildBits = function () {
    if (!bitsNodes.length) return;

    var rowHeight = 14.4;
    var rows = Math.ceil((window.innerHeight * 1.6) / rowHeight);

    bitsNodes.forEach(function (el) {
      var lines = [];

      for (var i = 0; i < rows; i++) {
        var line = '';
        for (var j = 0; j < 14; j++) {
          line += Math.random() > 0.5 ? '1' : '0';
        }
        lines.push(line);
      }

      /* duplicado exacto — o ciclo de -50% emenda sem costura */
      var half = lines.join('\n');
      el.textContent = half + '\n' + half;
    });
  };

  buildBits();
  window.addEventListener('resize', buildBits);

  /* 9.8 Primeira leitura ------------------------------------------------ */

  tick();

  if (typeof motionQuery !== 'undefined' && motionQuery.addEventListener) {
    motionQuery.addEventListener('change', function (event) {
      root.classList.toggle('motion-ready', !event.matches);
      requestTick();
    });
  }
})();
