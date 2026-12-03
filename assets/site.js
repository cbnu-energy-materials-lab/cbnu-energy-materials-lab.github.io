(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const text = value => value == null ? '' : String(value);
  const escape = value => text(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const list = value => Array.isArray(value) ? value : [];
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  const state = {};
  const views = $$('.view');
  const nav = $('#primary-nav');
  const menu = $('#menu-toggle');
  const defaultRouteLabels = {home:'Home',professor:'Professor',members:'Members',research:'Research',publications:'Publications',contact:'Contact'};
  const routeLabels = {...defaultRouteLabels};
  const initialText = new WeakMap();
  const initialPlaceholder = new WeakMap();
  const defaultBrandLogo = '/assets/images/eml-logo.png';
  const defaultHeroImage = 'assets/lattice.svg';
  const defaultHeroBackground = '/assets/images/hero-lab-background-hq.png';
  const defaultSectionBackgrounds = {
    members:'/assets/images/members-cover-v1.png',
    research:'/assets/images/research-cover-v1.png',
    publications:'/assets/images/publications-cover-v1.png'
  };
  const sectionCoverFrames = new Map();
  const sectionCoverSources = new WeakMap();
  const groups = [
    ['postdoc','Postdoctoral Researchers'],
    ['phd','Doctor Course'],
    ['masters','Master Course'],
    ['undergraduate','Undergraduate'],
    ['other','Researchers']
  ];
  const knownGroups = new Set(groups.map(group => group[0]));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let observer = null;
  let selectedGroup = 'all';
  let selectedTimelineYear = '';
  const revealReplays = new Map();
  const pendingReveals = new WeakSet();
  const motionPages = new Set(['professor','members','research','publications','contact']);
  let loading = false;
  let figureTrigger = null;
  let heroFrame = 0;
  let heroPendingTimeout = 0;
  function ensureRevealObserver() {
    if (observer || !('IntersectionObserver' in window) || reducedMotion.matches) return;
    try {
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target.isConnected && !entry.target.closest('[hidden]') && !pendingReveals.has(entry.target)) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      }, {threshold:0.08,rootMargin:'0px 0px -20px 0px'});
    } catch (_) { observer = null; }
  }
  ensureRevealObserver();
  function revealMotionEnabled(element) {
    return !!observer && !reducedMotion.matches && state.display?.theme?.animations !== false
      && !element?.closest('.view[data-view-motion="false"]');
  }
  function cancelRevealReplay(container) {
    const replay = revealReplays.get(container);
    if (!replay) return;
    cancelAnimationFrame(replay.frame);
    replay.elements.forEach(element => {
      pendingReveals.delete(element);
      element.style.removeProperty('transition');
      element.classList.add('is-visible');
    });
    revealReplays.delete(container);
  }
  function configureViewMotion() {
    if (!reducedMotion.matches && state.display?.theme?.animations !== false) ensureRevealObserver();
    for (const id of motionPages) {
      const enabled = id === 'publications' ? state.display?.publications?.timeline_motion !== false : state.display?.[id]?.motion !== false;
      const view = document.getElementById(id);
      if (!view) continue;
      const motion = !!observer && !reducedMotion.matches && state.display?.theme?.animations !== false && enabled;
      view.dataset.viewMotion = String(motion);
      if (!motion) {
        cancelRevealReplay(view);
        view.querySelectorAll('.reveal-ready').forEach(element => {
          observer?.unobserve(element);
          element.classList.add('is-visible');
        });
      }
    }
  }
  function revealIn(container) {
    if (!container) return;
    container.querySelectorAll('.reveal').forEach(element => {
      if (!element.closest('[hidden]') && !pendingReveals.has(element)) {
        if (!revealMotionEnabled(element)) { observer?.unobserve(element); element.classList.add('is-visible'); return; }
        if (element.classList.contains('is-visible')) return;
        element.classList.add('reveal-ready');
        try { observer.observe(element); }
        catch (_) { element.classList.add('is-visible'); }
      }
    });
  }
  function replayReveals(container,selector) {
    if (!container) return;
    cancelRevealReplay(container);
    const elements = Array.from(container.querySelectorAll(selector)).filter(element => !element.closest('[hidden]'));
    if (!revealMotionEnabled(container) || document.hidden) {
      elements.forEach(element => { observer?.unobserve(element); element.classList.add('is-visible'); });
      return;
    }
    elements.forEach(element => {
      observer.unobserve(element);
      pendingReveals.add(element);
      element.style.transition = 'none';
      element.classList.add('reveal-ready');
      element.classList.remove('is-visible');
    });
    const replay = {frame:0,elements};
    revealReplays.set(container,replay);
    // Let the reset state paint before re-observing, including repeated clicks on the active menu.
    replay.frame = requestAnimationFrame(() => {
      replay.frame = requestAnimationFrame(() => {
        if (revealReplays.get(container) !== replay) return;
        revealReplays.delete(container);
        elements.forEach(element => {
          pendingReveals.delete(element);
          element.style.removeProperty('transition');
          if (!element.isConnected || element.closest('[hidden]') || !revealMotionEnabled(element) || document.hidden) {
            element.classList.add('is-visible');
            return;
          }
          try { observer.observe(element); }
          catch (_) { element.classList.add('is-visible'); }
        });
      });
    });
  }
  function enterViewMotion(page) {
    const view = document.getElementById(page);
    if (!view || view.hidden) return;
    configureViewMotion();
    playSectionCoverIntro(page);
    if (motionPages.has(page)) replayReveals(view,'.reveal');
    revealIn(view);
  }
  function safeURL(value, relative = false) {
    const input = text(value).trim();
    if (!input || /[\u0000-\u001f\u007f]/.test(input)) return '';
    if (!relative && !/^https?:\/\//i.test(input)) return '';
    try {
      const url = new URL(input, document.baseURI);
      return ['http:','https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
    } catch (_) { return ''; }
  }
  function emailURL(value) {
    const email = text(value).trim();
    return /^[^\s<>"?&#]+@[^\s<>"?&#]+\.[^\s<>"?&#]+$/.test(email)
      ? 'mailto:' + encodeURIComponent(email).replace(/%40/g,'@') : '';
  }
  function valueAt(path) { return path.split('.').reduce((value,key) => value?.[key], state); }
  function displayText(path,fallback) {
    const value = valueAt('display.' + path);
    return typeof value === 'string' && value.trim() ? value.trim() : fallback;
  }
  function memberGroupLabel(key) {
    const value = state.memberGroupLabels?.[key];
    return typeof value === 'string' && value.trim() ? value.trim() : groups.find(group => group[0] === key)?.[1] || 'Researchers';
  }
  function hexColor(value) {
    const color = text(value).trim();
    if (/^#[0-9a-f]{6}$/i.test(color)) return color;
    if (/^#[0-9a-f]{3}$/i.test(color)) return '#' + color.slice(1).split('').map(digit => digit + digit).join('');
    return '';
  }
  function blendColor(color,toward,amount) {
    return '#' + [1,3,5].map(start => Math.round(parseInt(color.slice(start,start + 2),16) * (1 - amount) + toward * amount).toString(16).padStart(2,'0')).join('');
  }
  function boundedNumber(value,min,max,fallback) {
    const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
    return Number.isFinite(number) ? Math.min(max,Math.max(min,number)) : fallback;
  }
  function sectionCoverSettings(page) {
    return record(state.display?.[page]) ? state.display[page] : {};
  }
  function sectionCoverMotionEnabled(cover) {
    const page = cover?.dataset.sectionCover;
    const settings = sectionCoverSettings(page);
    const enabled = page === 'publications' ? settings.timeline_motion !== false : settings.motion !== false;
    return !!cover && cover.classList.contains('section-cover') && enabled && revealMotionEnabled(cover);
  }
  function stopSectionCoverIntro(cover) {
    const frame = sectionCoverFrames.get(cover);
    if (frame != null) cancelAnimationFrame(frame);
    sectionCoverFrames.delete(cover);
    cover.classList.remove('is-cover-pending','is-cover-playing');
    cover.classList.add('is-cover-static');
  }
  function stopSectionCoverIntros() {
    $$('[data-section-cover]').forEach(stopSectionCoverIntro);
  }
  function recoverSectionCoverImage(image) {
    const page = image.dataset.coverImage;
    const cover = image.closest('[data-section-cover]');
    if (!cover || !Object.prototype.hasOwnProperty.call(defaultSectionBackgrounds,page)) return;
    const fallback = safeURL(defaultSectionBackgrounds[page],true);
    // A failed custom upload falls back once; a missing default leaves the readable solid cover.
    if (fallback && image.src !== fallback) {
      image.hidden = false;
      image.src = fallback;
    } else {
      image.hidden = true;
      cover.classList.add('cover-background-unavailable');
    }
  }
  function configureSectionCovers() {
    for (const [page,fallback] of Object.entries(defaultSectionBackgrounds)) {
      const cover = document.querySelector('[data-section-cover="' + page + '"]');
      if (!cover) continue;
      const settings = sectionCoverSettings(page);
      cover.classList.toggle('section-cover',settings.cover_enabled !== false);
      cover.style.setProperty('--section-overlay-opacity',String(boundedNumber(settings.overlay_opacity,70,98,90) / 100));
      cover.style.setProperty('--section-background-position',boundedNumber(settings.background_position,0,100,65) + '%');
      const image = cover.querySelector('[data-cover-image]');
      const source = safeURL(settings.background_image,true) || safeURL(fallback,true);
      if (image && source && sectionCoverSources.get(image) !== source) {
        sectionCoverSources.set(image,source);
        image.hidden = false;
        cover.classList.remove('cover-background-unavailable');
        if (image.src !== source) image.src = source;
        else if (image.complete && !image.naturalWidth) recoverSectionCoverImage(image);
      }
      cover.dataset.coverMotion = String(sectionCoverMotionEnabled(cover));
      if (!sectionCoverMotionEnabled(cover)) stopSectionCoverIntro(cover);
    }
  }
  function playSectionCoverIntro(page) {
    stopSectionCoverIntros();
    const cover = document.querySelector('[data-section-cover="' + page + '"]');
    if (!cover) return;
    cover.dataset.coverMotion = String(sectionCoverMotionEnabled(cover));
    if (!sectionCoverMotionEnabled(cover) || cover.closest('[hidden]') || document.hidden) return;
    cover.classList.remove('is-cover-static');
    cover.classList.add('is-cover-pending');
    sectionCoverFrames.set(cover,requestAnimationFrame(() => {
      sectionCoverFrames.set(cover,requestAnimationFrame(() => {
        sectionCoverFrames.delete(cover);
        if (currentPage() !== page || cover.closest('[hidden]') || !sectionCoverMotionEnabled(cover) || document.hidden) {
          stopSectionCoverIntro(cover);
          return;
        }
        cover.classList.remove('is-cover-pending');
        cover.classList.add('is-cover-playing');
      }));
    }));
  }
  function heroSettings() {
    return record(state.display?.hero) ? state.display.hero : {};
  }
  function heroMotionEnabled() {
    return !reducedMotion.matches && state.display?.theme?.animations !== false && heroSettings().motion !== false;
  }
  function stopHeroIntro() {
    cancelAnimationFrame(heroFrame);
    clearTimeout(heroPendingTimeout);
    const hero = $('#home-hero');
    if (!hero) return;
    hero.classList.remove('is-intro-pending','is-intro-playing');
    hero.classList.add('is-intro-static');
  }
  function configureHero() {
    const hero = $('#home-hero');
    if (!hero) return;
    const settings = heroSettings();
    hero.classList.toggle('hero-cover',settings.cover_enabled !== false);
    hero.classList.toggle('hero-show-visual',settings.show_visual === true);
    hero.dataset.heroMotion = String(heroMotionEnabled());
    hero.style.setProperty('--hero-duration',boundedNumber(settings.duration,500,1400,760) + 'ms');
    hero.style.setProperty('--hero-overlay-opacity',String(boundedNumber(settings.overlay_opacity,60,98,90) / 100));
    const background = $('#hero-background-image');
    const source = safeURL(settings.background_image,true) || safeURL(defaultHeroBackground,true);
    if (background && source && background.src !== source) {
      background.hidden = false;
      hero.classList.remove('hero-background-unavailable');
      background.src = source;
    }
    if (!heroMotionEnabled()) stopHeroIntro();
  }
  function playHeroIntro() {
    stopHeroIntro();
    const hero = $('#home-hero');
    if (!hero || currentPage() !== 'home' || !heroMotionEnabled() || document.hidden) return;
    const stagger = boundedNumber(heroSettings().stagger,70,250,130);
    Array.from(hero.querySelectorAll('.hero-step')).filter(element => !element.hidden).forEach((element,index) => {
      element.style.setProperty('--hero-delay',(100 + Math.min(index,12) * stagger) + 'ms');
    });
    hero.classList.remove('is-intro-static');
    hero.classList.add('is-intro-pending');
    heroFrame = requestAnimationFrame(() => {
      heroFrame = requestAnimationFrame(() => {
        if (currentPage() !== 'home' || !heroMotionEnabled() || document.hidden) { stopHeroIntro(); return; }
        hero.classList.remove('is-intro-pending');
        hero.classList.add('is-intro-playing');
      });
    });
  }
  function applyAppearance() {
    const theme = record(state.display?.theme) ? state.display.theme : {};
    const root = document.documentElement;
    const accent = hexColor(theme.accent) || '#881743';
    root.style.setProperty('--wine',accent);
    root.style.setProperty('--wine-dark',blendColor(accent,0,.26));
    root.style.setProperty('--wine-light',blendColor(accent,255,.93));
    root.style.setProperty('--navy',hexColor(theme.hero_background) || '#142a36');
    root.style.setProperty('--logo-size',boundedNumber(theme.logo_size,40,84,64) + 'px');
    root.style.fontSize = boundedNumber(theme.font_size,16,20,16) + 'px';
    root.dataset.animations = String(theme.animations !== false);
    configureHero();
    configureViewMotion();
    configureSectionCovers();
    if (theme.animations === false) {
      observer?.disconnect();
      $$('.reveal-ready').forEach(element => element.classList.add('is-visible'));
    }
    const themeMeta = $('meta[name="theme-color"]');
    if (themeMeta) themeMeta.content = accent;
    Object.keys(routeLabels).forEach(key => { routeLabels[key] = displayText('navigation.' + key,defaultRouteLabels[key]); });
    menu.textContent = nav.classList.contains('is-open') ? displayText('common.close_button','Close') : displayText('common.menu_button','Menu');
  }
  function populateFields() {
    applyAppearance();
    $$('[data-text]').forEach(element => {
      if (!initialText.has(element)) initialText.set(element,element.textContent);
      if (state[element.dataset.text.split('.')[0]]) {
        const value = valueAt(element.dataset.text);
        element.textContent = element.dataset.text.startsWith('display.')
          ? typeof value === 'string' && value.trim() ? value : initialText.get(element)
          : text(value);
        if (element.hasAttribute('data-hide-empty')) element.hidden = !element.textContent.trim();
      }
    });
    $$('[data-placeholder]').forEach(element => {
      if (!initialPlaceholder.has(element)) initialPlaceholder.set(element,element.getAttribute('placeholder') || '');
      const value = valueAt(element.dataset.placeholder);
      element.setAttribute('placeholder',typeof value === 'string' && value.trim() ? value : initialPlaceholder.get(element));
    });
    $$('[data-href]').forEach(element => {
      if (!state[element.dataset.href.split('.')[0]]) return;
      const url = safeURL(valueAt(element.dataset.href));
      element.hidden = !url;
      if (url) element.href = url; else element.removeAttribute('href');
    });
    $$('[data-email]').forEach(element => {
      if (!state[element.dataset.email.split('.')[0]]) return;
      const url = emailURL(valueAt(element.dataset.email));
      element.hidden = !url;
      if (url) element.href = url; else element.removeAttribute('href');
    });
    $$('[data-phone]').forEach(element => {
      if (!state[element.dataset.phone.split('.')[0]]) return;
      const phone = text(valueAt(element.dataset.phone));
      const number = phone.replace(/[^\d+]/g,'');
      element.textContent = phone;
      element.hidden = !number;
      if (number) element.href = 'tel:' + number; else element.removeAttribute('href');
    });
    if (state.lab) {
      const lines = list(state.lab.home_headline).map(text).filter(line => line.trim());
      const headline = lines.length ? lines : [text(state.lab.name)];
      $('#home-title').innerHTML = headline.map((line,index) => '<span class="hero-line"><span class="hero-step' + (index === headline.length - 1 ? ' hero-accent' : '') + '">' + escape(line) + '</span></span>').join('\n');
      const logo = safeURL(state.lab.logo,true);
      $('#university-logo').hidden = !logo;
      if (logo) $('#university-logo').src = logo;
      $('#university-logo').alt = [state.lab.university,state.lab.university_ko].filter(Boolean).join(' — ');
      const brandLogo = safeURL(state.lab.brand_logo,true) || safeURL(defaultBrandLogo,true);
      const brandImage = $('#brand-logo');
      if (brandImage) {
        brandImage.hidden = false;
        brandImage.src = brandLogo;
        if ($('#brand-fallback')) $('#brand-fallback').hidden = true;
      }
      const favicon = $('#site-icon');
      if (favicon) {
        favicon.href = safeURL(state.lab.favicon,true) || brandLogo;
        favicon.removeAttribute('type');
      }
      const heroImage = $('#hero-image');
      if (heroImage) {
        heroImage.hidden = false;
        heroImage.src = safeURL(state.lab.hero_image,true) || safeURL(defaultHeroImage,true);
      }
      $('.brand').setAttribute('aria-label',text(state.lab.name) + ' home');
      $('meta[name="description"]').content = text(state.lab.intro);
      $('meta[property="og:title"]').content = [state.lab.name,state.lab.university].filter(Boolean).join(' | ');
      $('meta[property="og:description"]').content = text(state.lab.tagline);
    }
    if (state.contact && state.contact.phone_international === state.contact.phone) $('#contact-phone-international').hidden = true;
    updateTitle();
  }
  function placeholder(name) {
    const label = displayText('common.photo_placeholder','Photo coming soon');
    return '<div class="portrait placeholder" role="img" aria-label="' + escape(label + ' — ' + text(name)) + '"><svg viewBox="0 0 80 80" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="40" cy="26" r="13"/><path d="M15 70v-8a25 25 0 0 1 50 0v8"/></svg><small>' + escape(label) + '</small></div>';
  }
  function portrait(person) {
    const src = safeURL(person.photo,true);
    return src ? '<div class="portrait"><img src="' + escape(src) + '" alt="' + escape(person.name) + '" loading="lazy" decoding="async" width="240" height="320"></div>' : placeholder(person.name);
  }
  const envelope = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
  function renderMembers() {
    const members = list(state.members).filter(record);
    cancelRevealReplay($('#members'));
    $('#member-groups').querySelectorAll('.reveal').forEach(element => observer?.unobserve(element));
    const byGroup = new Map(groups.map(group => [group[0],[]]));
    members.forEach(person => byGroup.get(knownGroups.has(person.group) ? person.group : 'other').push(person));
    $$('[data-member-filter]').forEach(button => {
      const key = button.dataset.memberFilter;
      button.textContent = key === 'all' ? displayText('members.all_filter','All members') : memberGroupLabel(key);
    });
    $('#member-groups').innerHTML = groups.map(([key]) => {
      const people = byGroup.get(key);
      if (!people.length) return '';
      const label = escape(memberGroupLabel(key));
      return '<section class="member-group" data-group="' + key + '" aria-labelledby="group-' + key + '"><div class="group-heading page-reveal reveal" style="--reveal-delay:60ms"><h2 id="group-' + key + '">' + label + '</h2><span>' + people.length + '</span></div>' + people.map((person,index) => {
        const interests = list(person.research).map(text).filter(interest => interest.trim());
        const email = emailURL(person.email);
        return '<article class="member-card"><div class="member-photo page-reveal reveal from-left" style="--reveal-delay:' + (90 + index % 2 * 50) + 'ms">' + portrait(person) + '</div><div class="member-info page-reveal reveal from-right" style="--reveal-delay:' + (170 + index % 2 * 50) + 'ms"><p class="member-role">' + label + '</p><h3 class="member-name">' + escape(person.name) + (person.koName ? '<span class="member-ko" lang="ko">' + escape(person.koName) + '</span>' : '') + '</h3>' + (interests.length ? '<p class="research-label">' + escape(displayText('members.interests_label','Research Interests')) + '</p><ul class="research-lines">' + interests.map(interest => '<li>' + escape(interest) + '</li>').join('') + '</ul>' : '') + (email ? '<a class="member-email" href="' + escape(email) + '">' + envelope + '<span>' + escape(person.email) + '</span></a>' : '') + '</div></article>';
      }).join('') + '</section>';
    }).join('');
    const photographed = members.filter(person => safeURL(person.photo,true));
    const featured = photographed.filter(person => person.group === 'phd');
    photographed.forEach(person => { if (!featured.includes(person)) featured.push(person); });
    $('#home-portraits').innerHTML = featured.slice(0,3).map(portrait).join('');
    $('#home-portraits').hidden = !featured.length;
    filterMembers(false);
  }
  function filterMembers(replay = true) {
    let count = 0;
    $$('[data-member-filter]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.memberFilter === selectedGroup)));
    $$('.member-group').forEach(group => {
      group.hidden = selectedGroup !== 'all' && group.dataset.group !== selectedGroup;
      if (!group.hidden) count += group.querySelectorAll('.member-card').length;
      else group.querySelectorAll('.reveal').forEach(element => observer?.unobserve(element));
    });
    $('#member-count').textContent = count + ' ' + (count === 1 ? displayText('common.members_singular','member') : displayText('common.members_plural','members'));
    $('#members-empty').hidden = count !== 0;
    if (currentPage() === 'members' && !loading) {
      configureViewMotion();
      if (replay) replayReveals($('#members'),'#member-groups .reveal');
      revealIn($('#members'));
    }
  }
  function timeline(items,education = false) {
    return list(items).filter(record).map(item => '<div class="timeline-item"><p class="timeline-date">' + escape(item.period) + '</p><div><h3>' + escape(education ? item.degree : item.position) + '</h3>' + (!education && item.position_ko && item.position_ko !== item.position ? '<p lang="ko">' + escape(item.position_ko) + '</p>' : '') + '<p>' + escape(item.institution) + '</p>' + (item.department ? '<p>' + escape(item.department) + '</p>' : '') + '</div></div>').join('');
  }
  function renderProfessor() {
    const professor = state.professor;
    $('#professor-photo').innerHTML = portrait(professor);
    $('#professor-career').innerHTML = timeline(professor.career);
    $('#professor-education').innerHTML = timeline(professor.education,true);
    $('#professor-topics').innerHTML = list(professor.research_interests).map(interest => '<span class="topic-tag">' + escape(interest) + '</span>').join('');
  }
  const icons = [
    '<rect x="8" y="5" width="28" height="34" rx="3"/><path d="M17 5V2h10v3M22 12v10m-5-5h10M17 30h10"/>',
    '<path d="m22 3 16 9v20L22 41 6 32V12Z M6 12l16 10 16-10M22 22v19"/><circle cx="22" cy="22" r="4" fill="currentColor" stroke="none"/>',
    '<path d="M17 4v13L7 33a5 5 0 0 0 4 7h22a5 5 0 0 0 4-7L27 17V4M14 4h16M12 27h20"/><circle cx="20" cy="33" r="1"/><circle cx="28" cy="29" r="1"/>',
    '<path d="M22 3S8 18 8 28a14 14 0 0 0 28 0C36 18 22 3 22 3Z"/><path d="m23 17-7 12h7l-2 9 8-14h-7Z"/>'
  ];
  function renderResearch() {
    const areas = list(state.research.areas).filter(record);
    cancelRevealReplay($('#research'));
    $('#research-areas').querySelectorAll('.reveal').forEach(element => observer?.unobserve(element));
    $('#research-figures').querySelectorAll('.reveal').forEach(element => observer?.unobserve(element));
    $('#home-topics').innerHTML = areas.map((area,index) => '<a href="#research" class="topic-link reveal"><svg class="topic-icon" viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">' + icons[index % icons.length] + '</svg><h3>' + escape(area.short_title || area.title) + '</h3><p>' + escape(area.summary) + '</p></a>').join('');
    $('#research-areas').innerHTML = areas.map((area,index) => '<article class="research-area page-reveal reveal from-' + (index % 2 ? 'right' : 'left') + '" style="--reveal-delay:' + (80 + index % 2 * 100) + 'ms"><h2>' + escape(area.title) + '</h2><p class="subtitle-ko" lang="ko">' + escape(area.title_ko) + '</p><p>' + escape(area.description) + '</p><ul>' + list(area.topics).map(topic => '<li class="topic-tag">' + escape(topic) + '</li>').join('') + '</ul></article>').join('');
    const figures = list(state.research.figures).filter(figure => record(figure) && safeURL(figure.image,true));
    $('#research-figure-section').hidden = !figures.length;
    $('#research-figures').innerHTML = figures.map((figure,index) => '<figure class="figure-card' + (index === 0 ? ' wide' : '') + ' page-reveal reveal" style="--reveal-delay:' + (80 + index % 3 * 70) + 'ms"><button type="button" class="figure-open" data-title="' + escape(figure.title) + '" aria-label="' + escape(displayText('common.enlarge_label','Enlarge') + ': ' + text(figure.title)) + '"><img src="' + escape(safeURL(figure.image,true)) + '" alt="' + escape(figure.title) + '" loading="lazy" decoding="async"></button><figcaption><h3>' + escape(figure.title) + '</h3><p lang="ko">' + escape(figure.title_ko) + '</p></figcaption></figure>').join('');
  }
  function publicationCitation(publication) {
    let citation = text(publication.journal).trim();
    if (publication.volume) citation += ' ' + text(publication.volume);
    if (publication.issue) citation += ' (' + text(publication.issue) + ')';
    if (publication.pages) citation += (citation ? ', ' : '') + text(publication.pages);
    const year = publicationYearKey(publication);
    if (year !== 'undated') citation += ' (' + year + ')';
    return citation.trim();
  }
  function publicationDOI(publication) {
    const doi = text(publication.doi).trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'').replace(/^doi:\s*/i,'');
    return /^10\.\d{4,9}\/\S+$/i.test(doi) ? {label:doi,url:'https://doi.org/' + encodeURIComponent(doi).replace(/%2F/g,'/')} : null;
  }
  function publicationYearKey(publication) {
    const year = text(publication.year).trim();
    return /^[1-9]\d{3}$/.test(year) ? year : 'undated';
  }
  function publicationYearLabel(year) {
    return year === 'undated' ? displayText('publications.no_year','Year not specified') : year;
  }
  function publicationTitle(publication) {
    return text(publication.title).trim() || 'Untitled publication';
  }
  function publicationsByYear(publications) {
    return publications.map((publication,index) => {
      const year = publicationYearKey(publication);
      return {publication,index,rank:year === 'undated' ? -1 : Number(year)};
    })
      .sort((a,b) => b.rank - a.rank || a.index - b.index)
      .map(item => item.publication);
  }
  function publicationLink(publication) {
    const url = safeURL(publication.url);
    if (url) return {url,label:displayText('publications.view_paper','View publication')};
    const doi = publicationDOI(publication);
    return doi ? {url:doi.url,label:'DOI: ' + doi.label} : null;
  }
  function publicationCountLabel(count) {
    return count + ' ' + (count === 1 ? displayText('common.publications_singular','publication') : displayText('common.publications_plural','publications'));
  }
  function publicationThumbnail(publication,className) {
    const image = safeURL(publication.image,true);
    if (!image) return '';
    const description = text(publication.image_alt).trim() || publicationTitle(publication);
    return '<button type="button" class="figure-open ' + className + '" data-title="' + escape(description) + '" aria-label="' + escape(displayText('common.enlarge_label','Enlarge') + ': ' + description) + '"><img src="' + escape(image) + '" alt="' + escape(description) + '" loading="lazy" decoding="async"></button>';
  }
  function renderPublicationTimeline(publications) {
    const section = $('#publication-timeline-section');
    const tree = $('#publication-timeline');
    const yearNav = $('#publication-timeline-years');
    if (!section || !tree || !yearNav) return;
    tree.querySelectorAll('.reveal').forEach(element => observer?.unobserve(element));
    const selectedPapers = publications.filter(publication => publication.show_in_timeline !== false);
    section.hidden = state.publications.timeline_enabled === false || selectedPapers.length === 0;
    if (section.hidden) {
      tree.replaceChildren();
      yearNav.replaceChildren();
      if ($('#publication-timeline-status')) $('#publication-timeline-status').textContent = '';
      selectedTimelineYear = '';
      return;
    }
    const byYear = new Map();
    selectedPapers.forEach(publication => {
      const year = publicationYearKey(publication);
      if (!byYear.has(year)) byYear.set(year,[]);
      byYear.get(year).push(publication);
    });
    if (selectedTimelineYear && !byYear.has(selectedTimelineYear)) selectedTimelineYear = '';
    yearNav.innerHTML = [['',displayText('publications.all_years','All years')],...Array.from(byYear.keys()).map(year => [year,publicationYearLabel(year)])]
      .map(([value,label]) => '<button type="button" class="publication-year-button" data-timeline-year="' + escape(value) + '" aria-pressed="' + String(value === selectedTimelineYear) + '">' + escape(label) + '</button>').join('');
    let branchIndex = 0;
    tree.innerHTML = Array.from(byYear,([year,papers]) => {
      const branches = papers.map(publication => {
        const side = branchIndex++ % 2 === 0 ? 'left' : 'right';
        const thumbnail = publicationThumbnail(publication,'pub-timeline-image');
        const authors = escape(publication.authors).replace(/A\. Byeon/g,'<strong>A. Byeon</strong>');
        const summary = text(publication.summary).trim();
        const link = publicationLink(publication);
        return '<div class="pub-branch side-' + side + ' reveal" style="--reveal-delay:' + (side === 'left' ? 70 : 150) + 'ms"><article class="pub-timeline-card' + (thumbnail ? ' has-image' : '') + '">' + thumbnail + '<div class="pub-timeline-body"><p class="pub-timeline-journal">' + escape(publicationCitation(publication)) + '</p><h4 class="pub-timeline-title">' + escape(publicationTitle(publication)) + '</h4><p class="pub-timeline-authors">' + authors + '</p>' + (summary ? '<p class="pub-timeline-summary">' + escape(summary) + '</p>' : '') + (link ? '<div class="pub-timeline-links"><a href="' + escape(link.url) + '" target="_blank" rel="noopener noreferrer">' + escape(displayText('publications.view_paper','View publication')) + '</a></div>' : '') + '</div></article></div>';
      }).join('');
      return '<section class="pub-year-group" data-year="' + escape(year) + '" aria-labelledby="publication-year-' + escape(year) + '"><div class="pub-year-heading reveal"><h3 class="pub-year-label" id="publication-year-' + escape(year) + '">' + escape(publicationYearLabel(year)) + '</h3><p class="pub-year-count">' + escape(publicationCountLabel(papers.length)) + '</p></div><div class="pub-year-branches">' + branches + '</div></section>';
    }).join('');
    filterPublicationTimeline(false);
  }
  function filterPublicationTimeline(replay = true) {
    const section = $('#publication-timeline-section');
    if (!section || section.hidden) return;
    let count = 0;
    section.querySelectorAll('[data-timeline-year]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.timelineYear === selectedTimelineYear)));
    section.querySelectorAll('.pub-year-group').forEach(group => {
      group.hidden = !!selectedTimelineYear && group.dataset.year !== selectedTimelineYear;
      if (!group.hidden) count += group.querySelectorAll('.pub-timeline-card').length;
      else group.querySelectorAll('.reveal').forEach(element => observer?.unobserve(element));
    });
    const status = $('#publication-timeline-status');
    if (status) status.textContent = (selectedTimelineYear ? publicationYearLabel(selectedTimelineYear) : displayText('publications.all_years','All years')) + ' · ' + publicationCountLabel(count);
    if (replay && currentPage() === 'publications' && !loading) {
      configureViewMotion();
      replayReveals($('#publications'),'.pub-year-heading, .pub-branch');
    }
  }
  function renderPublications() {
    const cmsPublications = list(state.publications.items).filter(record);
    const publications = publicationsByYear(cmsPublications);
    cancelRevealReplay($('#publications'));
    renderPublicationTimeline(publications);
    $('#publication-list').querySelectorAll('.reveal').forEach(element => observer?.unobserve(element));
    $('#publication-list').innerHTML = publications.map((publication,index) => {
      const link = publicationLink(publication);
      const authors = escape(publication.authors).replace(/A\. Byeon/g,'<strong>A. Byeon</strong>');
      const thumbnail = publicationThumbnail(publication,'publication-image');
      const year = publicationYearKey(publication);
      const searchText = ['title','authors','journal','doi','url','summary'].map(key => text(publication[key])).join(' ');
      return '<article class="publication-item page-reveal reveal' + (thumbnail ? ' has-image' : '') + '" style="--reveal-delay:' + (60 + index % 3 * 50) + 'ms" data-year="' + escape(year) + '" data-search="' + escape(searchText) + '"><p class="pub-year">' + escape(publicationYearLabel(year)) + '</p>' + thumbnail + '<div class="pub-body"><h3 class="pub-title">' + escape(publicationTitle(publication)) + '</h3><p class="pub-authors">' + authors + '</p><p class="pub-journal">' + escape(publicationCitation(publication)) + '</p>' + (link ? '<a class="doi-link" href="' + escape(link.url) + '" target="_blank" rel="noopener noreferrer">' + escape(link.label) + '</a>' : '') + '</div></article>';
    }).join('');
    const previousYear = $('#publication-year').value;
    const years = [...new Set(publications.map(publicationYearKey))];
    $('#publication-year').innerHTML = '<option value="">' + escape(displayText('publications.all_years','All years')) + '</option>' + years.map(year => '<option value="' + escape(year) + '">' + escape(publicationYearLabel(year)) + '</option>').join('');
    if (years.includes(previousYear)) $('#publication-year').value = previousYear;
    // Homepage feature follows the CMS list, independently of the year-sorted archive.
    const first = cmsPublications[0];
    $('#home-publication-section').hidden = !first;
    if (first) {
      const link = publicationLink(first);
      $('#home-publication').innerHTML = '<article class="home-pub reveal"><p class="pub-year-large">' + escape(publicationYearLabel(publicationYearKey(first))) + '</p><div><h3>' + escape(publicationTitle(first)) + '</h3><p>' + escape(publicationCitation(first)) + '</p>' + (link ? '<a class="text-link" href="' + escape(link.url) + '" target="_blank" rel="noopener noreferrer">' + escape(displayText('home.read_publication','Read publication')) + '</a>' : '') + '</div></article>';
    } else $('#home-publication').replaceChildren();
    filterPublications();
  }
  function filterPublications() {
    const needle = $('#publication-query').value.trim().toLocaleLowerCase();
    const year = $('#publication-year').value;
    let count = 0;
    $$('.publication-item').forEach(item => {
      const matches = (!needle || (item.dataset.search || item.textContent).toLocaleLowerCase().includes(needle)) && (!year || item.dataset.year === year);
      item.hidden = !matches;
      if (matches) count++;
      else observer?.unobserve(item);
    });
    $('#publication-count').textContent = publicationCountLabel(count);
    $('#publication-empty').hidden = count > 0;
    // Search changes only the results; reveal newly shown rows without replaying the page.
    if (currentPage() === 'publications' && !loading) revealIn($('#publication-archive'));
  }
  function currentPage() {
    const requested = location.hash.slice(1).split('/')[0];
    return Object.prototype.hasOwnProperty.call(routeLabels,requested) ? requested : 'home';
  }
  function updateTitle() {
    const lab = state.lab?.name || 'Energy Materials Laboratory';
    document.title = currentPage() === 'home' ? lab + ' | CBNU' : routeLabels[currentPage()] + ' | ' + lab + ' · CBNU';
  }
  function closeMenu() {
    nav.classList.remove('is-open');
    menu.setAttribute('aria-expanded','false');
    menu.textContent = displayText('common.menu_button','Menu');
  }
  function route(focusHeading) {
    const page = currentPage();
    stopSectionCoverIntros();
    for (const view of views) {
      view.hidden = view.id !== page;
      if (view.hidden) {
        cancelRevealReplay(view);
        view.querySelectorAll('.reveal').forEach(element => observer?.unobserve(element));
      }
    }
    nav.querySelectorAll('a').forEach(anchor => {
      if (anchor.getAttribute('href') === '#' + page) anchor.setAttribute('aria-current','page');
      else anchor.removeAttribute('aria-current');
    });
    updateTitle();
    closeMenu();
    window.scrollTo(0,0);
    const active = document.getElementById(page);
    if (focusHeading) active.querySelector('h1')?.focus({preventScroll:true});
    if (page === 'home' && state.lab && !loading) playHeroIntro();
    else if (page !== 'home') stopHeroIntro();
    // Reset synchronously before this newly selected view can paint at its final position.
    if (!loading && (!motionPages.has(page) || state[page])) enterViewMotion(page);
  }
  function closeDialog() {
    const dialog = $('#figure-dialog');
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
    figureTrigger?.focus({preventScroll:true});
  }
  function validateData(kind,data) {
    if (!record(data)) throw new Error('Invalid content: ' + kind);
    if (kind === 'site') {
      for (const key of ['lab','contact']) {
        if (data[key] == null) data[key] = {};
        if (!record(data[key])) throw new Error('Invalid site content');
      }
    }
    const arrays = {members:['members'],research:['areas','figures'],publications:['items']}[kind] || [];
    for (const key of arrays) {
      // Pages CMS may omit an optional field when the editor clears it.
      if (data[key] == null) data[key] = [];
      if (!Array.isArray(data[key])) throw new Error('Invalid content list: ' + kind);
    }
    return data;
  }
  async function loadData() {
    if (loading) return;
    loading = true;
    $('#main').setAttribute('aria-busy','true');
    $('#reload-data').disabled = true;
    $('#site-status').classList.remove('is-error');
    $('#site-status-text').textContent = 'Loading laboratory information…';
    $('#reload-data').hidden = true;
    $('#status-source').hidden = true;
    const delayedStatus = setTimeout(() => { $('#site-status').hidden = false; },350);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),15000);
    const kinds = ['site','professor','members','research','publications','display'];
    const results = await Promise.allSettled(kinds.map(async kind => {
      const response = await fetch(new URL('data/' + kind + '.json',document.baseURI),{cache:'no-store',signal:controller.signal});
      if (!response.ok) throw new Error('Content request failed: ' + kind);
      return validateData(kind,await response.json());
    }));
    clearTimeout(timeout);
    clearTimeout(delayedStatus);
    const failed = [];
    results.forEach((result,index) => {
      const kind = kinds[index];
      if (result.status === 'rejected') {
        // Presentation settings are optional so older content still loads during an upgrade.
        if (kind === 'display') { if (!state.display) state.display = {}; }
        else failed.push(kind);
        return;
      }
      if (kind === 'site') Object.assign(state,result.value);
      else if (kind === 'members') {
        state.members = result.value.members;
        state.memberGroupLabels = record(result.value.group_labels) ? result.value.group_labels : {};
      }
      else state[kind] = result.value;
    });
    try {
      populateFields();
      if (state.members) renderMembers();
      if (state.professor) renderProfessor();
      if (state.research) renderResearch();
      if (state.publications) renderPublications();
    } catch (error) {
      failed.push('display');
      console.error('Laboratory content could not be displayed.',error);
    }
    $('#site-status').hidden = failed.length === 0;
    if (failed.length) {
      $('#site-status').classList.add('is-error');
      $('#site-status-text').textContent = 'Some laboratory information could not be loaded. Please try again.';
      $('#reload-data').hidden = false;
      $('#status-source').hidden = false;
    }
    document.documentElement.dataset.contentState = failed.length ? 'error' : 'ready';
    $('#main').setAttribute('aria-busy','false');
    $('#reload-data').disabled = false;
    loading = false;
    if (currentPage() === 'home') playHeroIntro();
    enterViewMotion(currentPage());
  }
  menu.addEventListener('click',() => {
    const open = !nav.classList.contains('is-open');
    nav.classList.toggle('is-open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.textContent = open ? displayText('common.close_button','Close') : displayText('common.menu_button','Menu');
  });
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) { closeMenu(); menu.focus(); }
  });
  document.addEventListener('click',event => {
    if (!event.target.closest('.site-header')) closeMenu();
    const figure = event.target.closest('.figure-open');
    if (figure) {
      const source = figure.querySelector('img');
      if (!source || figure.disabled) return;
      $('#dialog-image').src = source.src;
      $('#dialog-image').alt = source.alt;
      $('#dialog-title').textContent = figure.dataset.title;
      figureTrigger = figure;
      const dialog = $('#figure-dialog');
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else { dialog.setAttribute('open',''); dialog.scrollIntoView(); }
      return;
    }
    const anchor = event.target.closest('a[href^="#"]');
    if (!anchor || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (anchor.classList.contains('skip-link')) {
      event.preventDefault(); views.find(view => !view.hidden)?.querySelector('h1')?.focus({preventScroll:false});
    } else if (anchor.getAttribute('href') === location.hash) { event.preventDefault(); route(true); }
  });
  document.addEventListener('error',event => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    if (image.hasAttribute('data-cover-image')) {
      recoverSectionCoverImage(image);
      return;
    }
    if (image.id === 'hero-background-image') {
      const fallback = safeURL(defaultHeroBackground,true);
      if (image.src !== fallback) image.src = fallback;
      else {
        image.hidden = true;
        $('#home-hero')?.classList.add('hero-background-unavailable');
      }
      return;
    }
    if (image.id === 'brand-logo') {
      const fallback = safeURL(defaultBrandLogo,true);
      if (image.src !== fallback) image.src = fallback;
      else {
        image.hidden = true;
        if ($('#brand-fallback')) $('#brand-fallback').hidden = false;
      }
      return;
    }
    if (image.id === 'hero-image') {
      const fallback = safeURL(defaultHeroImage,true);
      if (image.src !== fallback) image.src = fallback;
      else image.hidden = true;
      return;
    }
    const container = image.closest('.portrait');
    if (container) container.outerHTML = placeholder(image.alt);
    const figure = image.closest('.figure-open');
    if (figure?.classList.contains('publication-image')) {
      figure.closest('.publication-item')?.classList.remove('has-image');
      figure.remove();
      return;
    }
    if (figure?.classList.contains('pub-timeline-image')) {
      figure.closest('.pub-timeline-card')?.classList.remove('has-image');
      figure.remove();
      return;
    }
    if (figure) { figure.disabled = true; figure.setAttribute('aria-label','Image unavailable: ' + image.alt); }
  },true);
  $$('[data-member-filter]').forEach(button => button.addEventListener('click',() => { selectedGroup = button.dataset.memberFilter; filterMembers(); }));
  $('#publication-query').addEventListener('input',filterPublications);
  $('#publication-year').addEventListener('change',filterPublications);
  $('#publication-reset').addEventListener('click',() => { $('#publication-query').value = ''; $('#publication-year').value = ''; filterPublications(); $('#publication-query').focus(); });
  $('#publication-timeline-years')?.addEventListener('click',event => {
    const button = event.target.closest('[data-timeline-year]');
    if (!button || !event.currentTarget.contains(button)) return;
    selectedTimelineYear = button.dataset.timelineYear || '';
    filterPublicationTimeline();
  });
  $('#publication-list-jump')?.addEventListener('click',() => {
    $('#publication-query').value = '';
    $('#publication-year').value = '';
    filterPublications();
    const heading = $('#publication-archive-title');
    if (!heading) return;
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start',behavior:reducedMotion.matches || state.display?.theme?.animations === false ? 'auto' : 'smooth'});
  });
  $('#dialog-close').addEventListener('click',closeDialog);
  $('#figure-dialog').addEventListener('click',event => {
    const dialog = $('#figure-dialog');
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeDialog();
  });
  $('#back-top').addEventListener('click',() => {
    window.scrollTo({top:0,behavior:reducedMotion.matches || state.display?.theme?.animations === false ? 'auto' : 'smooth'});
    views.find(view => !view.hidden)?.querySelector('h1')?.focus({preventScroll:true});
  });
  $('#reload-data').addEventListener('click',loadData);
  window.addEventListener('hashchange',() => route(true));
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change',() => {
    if (reducedMotion.matches) { observer?.disconnect(); $$('.reveal-ready').forEach(element => element.classList.add('is-visible')); }
    configureHero();
    configureViewMotion();
    configureSectionCovers();
    if (!reducedMotion.matches && currentPage() === 'home' && !loading) playHeroIntro();
    if (!reducedMotion.matches && !loading && motionPages.has(currentPage())) enterViewMotion(currentPage());
  });
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) {
      stopHeroIntro();
      stopSectionCoverIntros();
      views.forEach(cancelRevealReplay);
    }
  });
  $('#copyright-year').textContent = new Date().getFullYear();
  route(false);
  document.body.classList.add('has-js');
  if (currentPage() === 'home' && heroMotionEnabled()) {
    $('#home-hero')?.classList.add('is-intro-pending');
    // Always show the fallback content if the network is slow or content loading fails.
    heroPendingTimeout = setTimeout(stopHeroIntro,1800);
  }
  loadData();
})();
