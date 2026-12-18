(() => {
  const root = document.documentElement;
  const find = selector => document.querySelector(selector);
  const menu = find('.menu');
  const nav = find('nav');
  const header = find('header');
  const news = find('#news');
  const selected = find('#selected');
  const projects = find('#open-source');
  const talks = find('#talks');
  const toggleMenu = open => {
    menu.setAttribute('aria-expanded', open);
    nav.classList.toggle('open', open);
    menu.querySelector('use').setAttribute('href', open ? '#close' : '#menu');
  };
  menu.onclick = () => toggleMenu(!nav.classList.contains('open'));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  find('.language').onclick = event => {
    event.currentTarget.hash = location.hash;
  };
  find('.theme').onclick = () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch {}
  };

  const desktop = matchMedia('(min-width: 760px)');
  const listing = find('.listing');
  const papers = [...listing.querySelectorAll('article')];
  const dialog = find('#citation');
  const viewer = find('#viewer');
  const copy = dialog.querySelector('.copy');
  const copyLabel = copy.textContent;
  const contents = dialog.querySelector('pre');
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(contents.textContent);
      copy.textContent = copy.dataset.success;
    } catch {
      window.getSelection().selectAllChildren(contents);
      copy.textContent = copy.dataset.manual;
    }
  };
  for (const modal of [dialog, viewer]) {
    modal.onclick = event => {
      if (event.target !== modal) return;
      const b = modal.getBoundingClientRect();
      if (event.clientX < b.left || event.clientX > b.right ||
          event.clientY < b.top || event.clientY > b.bottom) modal.close();
    };
  }

  // The thumbnail links straight to the full figure when scripts are disabled.
  for (const figure of listing.querySelectorAll('.figure')) {
    figure.onclick = event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const img = viewer.querySelector('img');
      img.alt = figure.querySelector('img').alt;
      img.src = figure.href;
      viewer.querySelector('.original').href = figure.href;
      viewer.querySelector('h2').textContent = figure.dataset.number + ' · ' + img.alt;
      viewer.querySelector('.source').href = figure.dataset.source;
      viewer.showModal();
    };
  }

  // Always show Shiyang in the correct position, even on a long author list.
  function authorLine(line, full) {
    const names = line.dataset.names.split(', ');
    const index = names.indexOf('Shiyang Feng');
    const limit = desktop.matches ? 4 : 2;
    const compact = names.length > (desktop.matches ? 6 : 4);
    const shown = !compact || full ? names : names.slice(0, limit);
    if (compact && !full && index >= limit) {
      if (index > limit) shown.push('…');
      shown.push(names[index]);
    }
    // Reuse the name with its publication-specific role, including after a resize.
    const self = line.querySelector('strong');
    line.replaceChildren();
    shown.forEach((name, i) => {
      if (i) line.append(name === '…' || shown[i-1] === '…' ? ' ' : ', ');
      line.append(name === 'Shiyang Feng' ? self : name);
    });
    if (compact) {
      const button = document.createElement('button');
      button.setAttribute('aria-expanded', full);
      button.setAttribute('aria-label', full ? listing.dataset.fewer : listing.dataset.authors);
      button.textContent = full ? listing.dataset.fewer : index === names.length - 1 ? '(+)' : 'et al.';
      button.onclick = () => {
        authorLine(line, !full);
        line.querySelector('button').focus({preventScroll: true});
      };
      line.append(full || index === names.length - 1 ? ' ' : ', ', button);
    }
  }
  const normalize = text => text.toLowerCase().replace(/[\s.:–-]+/g, '');
  const keywords = papers.map(paper => {
    const line = paper.querySelector('.authors');
    authorLine(line, false);
    paper.querySelector('.cite').onclick = () => {
      contents.textContent = paper.querySelector('template').content.textContent;
      copy.textContent = copyLabel;
      dialog.showModal();
      contents.scrollTop = 0;
    };
    return normalize([paper.id, paper.dataset.alias, paper.querySelector('h3').textContent, line.dataset.names,
      paper.querySelector('.venue').textContent, paper.querySelector('h3 a').href].join(' '));
  });

  const section = find('#publications');
  const lookup = find('#lookup');
  const query = find('#query');
  const search = find('.search');
  const pagers = section.querySelectorAll('.pager');
  const pageSize = 7;
  let currentPage = 0;

  function filter() {
    const terms = query.value.trim().split(/\s+/).map(normalize);
    const matches = papers.filter((paper, i) => terms.every(word => keywords[i].includes(word)));
    const count = matches.length;
    const pages = Math.ceil(count / pageSize);
    currentPage = Math.max(0, Math.min(currentPage, pages - 1));
    const start = currentPage * pageSize;
    const visible = matches.slice(start, start + pageSize);
    papers.forEach(paper => { paper.hidden = !visible.includes(paper); });
    for (const pager of pagers) {
      pager.hidden = pages <= 1;
      pager.querySelector('span').textContent = (start + 1) + '–' + (start + visible.length) + ' / ' + count;
      pager.querySelector('.previous').disabled = currentPage === 0;
      pager.querySelector('.next').disabled = currentPage >= pages - 1;
    }
    find('output').textContent = count + ' / ' + papers.length;
    find('.empty').hidden = count > 0;
    setCurrent();
  }
  for (const pager of pagers) {
    pager.onclick = event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      currentPage += button.classList.contains('previous') ? -1 : 1;
      filter();
      if (pager !== pagers[0]) {
        section.scrollIntoView();
        listing.querySelector('article:not([hidden]) h3 a').focus({preventScroll: true});
      }
    };
  }
  desktop.addEventListener('change', () => {
    papers.forEach(paper => {
      const line = paper.querySelector('.authors');
      authorLine(line, !!line.querySelector('[aria-expanded=true]'));
    });
  });

  function toggleSearch(open, pageIndex = 0) {
    currentPage = pageIndex;
    lookup.hidden = !open;
    search.setAttribute('aria-expanded', open);
    query.value = '';
    filter();
  }
  search.onclick = () => {
    toggleSearch(lookup.hidden);
    if (!lookup.hidden) {
      section.scrollIntoView();
      query.focus({preventScroll: true});
    }
  };
  lookup.querySelector('button').onclick = () => { toggleSearch(false); search.focus(); };
  query.oninput = () => { currentPage = 0; filter(); };
  query.onkeydown = e => {
    if (e.key === 'Escape' && !query.value) lookup.querySelector('button').click();
  };
  find('.empty button').onclick = () => {query.value = ''; filter(); query.focus();};

  const cards = find('#cards');
  const back = find('.previous-card');
  const forward = find('.next-card');
  function updateCards() {
    back.disabled = cards.scrollLeft <= 1;
    forward.disabled = cards.scrollLeft + cards.clientWidth >= cards.scrollWidth - 1;
  }
  function stepCards(direction) {
    const step = cards.children[1].offsetLeft - cards.children[0].offsetLeft;
    cards.scrollBy({left: direction * step});
  }
  back.onclick = () => stepCards(-1);
  forward.onclick = () => stepCards(1);
  cards.addEventListener('scroll', updateCards, {passive: true});
  window.addEventListener('resize', updateCards);
  updateCards();

  function setCurrent() {
    header.classList.toggle('scrolled', window.scrollY > 16);
    const bottom = window.innerHeight + window.scrollY >= root.scrollHeight - 3;
    const boundary = header.offsetHeight + 74;
    const id = window.scrollY < 10 ? '#about' :
      bottom && ['#open-source', '#selected'].includes(location.hash) ? location.hash :
      bottom || talks.getBoundingClientRect().top < boundary ? '#talks' :
      projects.getBoundingClientRect().top < boundary ? '#open-source' :
      selected.getBoundingClientRect().top < boundary ? '#selected' :
      section.getBoundingClientRect().top < boundary ? '#publications' :
      news.getBoundingClientRect().top < boundary ? '#news' : '#about';
    if (nav.querySelector('[aria-current]')?.hash === id) return;
    for (const a of nav.children) {
      if (a.hash === id) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll', setCurrent, {passive: true});
  window.addEventListener('resize', setCurrent);
  function route() {
    if (location.hash === '#all') {
      toggleSearch(false);
      section.scrollIntoView({behavior: 'instant'});
    } else {
      const index = papers.findIndex(p => '#' + p.id === location.hash);
      if (index < 0) { setCurrent(); return; }
      toggleSearch(false, Math.floor(index / pageSize));
      papers[index].scrollIntoView({block: 'nearest', behavior: 'instant'});
    }
  }
  filter();
  route();
  window.addEventListener('hashchange', route);
})();
