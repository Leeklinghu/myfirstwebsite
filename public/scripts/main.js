"use strict";
// Page-view counter from the class BasicStaticWebsite template, kept and translated.
class Main {
    constructor() {
        this.pageViewsKey = 'pageViewsCount';
        this.initializeCounter();
        this.incrementCount();
    }

    initializeCounter() {
        if (!localStorage.getItem(this.pageViewsKey)) {
            localStorage.setItem(this.pageViewsKey, '0');
        }
    }

    incrementCount() {
        let currentCount = parseInt(localStorage.getItem(this.pageViewsKey));
        currentCount++;
        localStorage.setItem(this.pageViewsKey, currentCount.toString());
    }

    get count() {
        return localStorage.getItem(this.pageViewsKey);
    }
}

(() => {
    const I18N = {
        en: {
            pageTitle: 'TFT / JCC Match Report',
            title: 'TFT / JCC Match Report',
            signIn: 'Sign in with Google', signOut: 'Sign out',
            reportTitle: 'Season report', scope: 'Counts only matches logged by hand.',
            allPlatforms: 'All', jcc: 'JCC', season: 'Season', allSeasons: 'All seasons',
            games: 'Games', avgPlace: 'Avg place', top4: 'Top 4', wins: 'Wins',
            distribution: 'Placements', lastPlaces: 'Latest placements', noData: 'No matches yet',
            spotlightTitle: 'Spotlight', recentTitle: 'Recent matches',
            noSpotlight: 'No spotlight yet',
            noSpotlightHint: 'Sign in, log a match and tick “Show this match as the spotlight”.',
            noScreenshot: 'No screenshot',
            noMatches: 'No matches for this filter.',
            spotlightTag: 'Spotlight', deleteBtn: 'Delete', confirmDelete: 'Delete this match?',
            logTitle: 'Log a match', privateNote: 'Only you can see the matches you log.',
            platform: 'Platform', date: 'Date', place: 'Placement', choose: 'Choose', comp: 'Comp',
            seasonPh: 'e.g. S13', compPh: 'Carry and key traits',
            storyZh: 'Chinese recap (optional)', storyEn: 'English recap (optional)',
            screenshot: 'Screenshot (optional)', screenshotHint: 'PNG, JPEG or WebP. Compressed before saving.',
            featureIt: 'Show this match as the spotlight', save: 'Save match',
            saving: 'Saving…', saved: 'Saved.', savedReload: 'Saved. Reload to see it.',
            saveFailed: 'Could not save. Check the image and your connection.',
            needFields: 'Enter a season and a comp.',
            badImage: 'Choose a PNG, JPEG or WebP image.', bigImage: 'That image is too large.',
            deleteFailed: 'Could not delete. Try again.',
            authFailed: 'Sign-in failed. Try again.', authMissing: 'Sign-in is not available right now.',
            publicFailed: 'Could not load the public matches.', privateFailed: 'Could not load your matches.',
            screenshotAlt: 'End-of-game screenshot',
            visits: n => `You have visited this page ${n} time${n === '1' ? '' : 's'} on this browser.`,
            footer: 'Logged by hand. Not connected to any game account.',
            ordinal: n => n + (['th', 'st', 'nd', 'rd'][n] || 'th'),
            platformName: p => p,
        },
        zh: {
            pageTitle: '金铲铲 / TFT 战报',
            title: '金铲铲 / TFT 战报',
            signIn: 'Google 登录', signOut: '退出登录',
            reportTitle: '赛季战报', scope: '只统计手动收录的对局。',
            allPlatforms: '全部', jcc: '金铲铲', season: '赛季', allSeasons: '全部赛季',
            games: '场次', avgPlace: '平均名次', top4: '前四率', wins: '登顶',
            distribution: '名次分布', lastPlaces: '最近名次', noData: '还没有对局',
            spotlightTitle: '高光时刻', recentTitle: '最近战绩',
            noSpotlight: '还没有高光对局',
            noSpotlightHint: '登录后记录一局，勾选「设为高光」，它就会显示在这里。',
            noScreenshot: '暂无截图',
            noMatches: '当前筛选下没有对局。',
            spotlightTag: '高光', deleteBtn: '删除', confirmDelete: '确定删除这局吗？',
            logTitle: '记录一局', privateNote: '你记录的对局只有自己能看到。',
            platform: '平台', date: '日期', place: '名次', choose: '选择', comp: '阵容',
            seasonPh: '例如：S13', compPh: '主 C 与核心羁绊',
            storyZh: '中文复盘（选填）', storyEn: '英文复盘（选填）',
            screenshot: '截图（选填）', screenshotHint: '支持 PNG、JPEG、WebP，保存前会自动压缩。',
            featureIt: '设为高光', save: '保存',
            saving: '保存中…', saved: '已保存。', savedReload: '已保存，刷新后可见。',
            saveFailed: '保存失败，请检查图片和网络。',
            needFields: '请填写赛季和阵容。',
            badImage: '请选择 PNG、JPEG 或 WebP 图片。', bigImage: '图片太大了。',
            deleteFailed: '删除失败，请重试。',
            authFailed: '登录失败，请重试。', authMissing: '暂时无法登录。',
            publicFailed: '公开战绩加载失败。', privateFailed: '你的战绩加载失败。',
            screenshotAlt: '结算截图',
            visits: n => `你在这个浏览器上访问了本页 ${n} 次。`,
            footer: '手动记录，不连接任何游戏账号。',
            ordinal: n => `第 ${n} 名`,
            platformName: p => (p === 'JCC' ? '金铲铲' : p),
        },
    };

    const $ = id => document.getElementById(id);
    const el = (tag, cls, text) => {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    };
    const saved = localStorage.getItem('lang');
    let lang = saved in I18N ? saved : (/^zh/i.test(navigator.language) ? 'zh' : 'en');
    const t = (key, ...args) => { const v = I18N[lang][key]; return typeof v === 'function' ? v(...args) : v; };

    const visits = new Main();
    const store = window.reportStore;
    const form = $('matchForm');
    let published = [], personal = [], session = 0, user = null, revision = 0, platform = '';
    let notice = '', formNotice = '';

    function applyLanguage() {
        document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
        document.title = t('pageTitle');
        document.querySelectorAll('[data-i18n]').forEach(n => { n.textContent = t(n.dataset.i18n); });
        document.querySelectorAll('[data-i18n-ph]').forEach(n => { n.placeholder = t(n.dataset.i18nPh); });
        document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
        $('auth').textContent = t(user ? 'signOut' : 'signIn');
        $('count').textContent = t('visits', visits.count);
        $('notice').textContent = notice ? t(notice) : '';
        $('formStatus').textContent = formNotice ? t(formNotice) : '';
        render();
    }
    function setNotice(key) { notice = key; $('notice').textContent = key ? t(key) : ''; }
    function setFormNotice(key) { formNotice = key; $('formStatus').textContent = key ? t(key) : ''; }

    function badge(place, big) {
        const b = el('span', 'place' + (big ? ' big' : ''), String(place));
        b.dataset.place = place;
        b.title = t('ordinal', place);
        return b;
    }
    const story = m => (lang === 'zh' ? (m.storyZh || m.storyEn) : (m.storyEn || m.storyZh)) || '';
    const meta = m => [t('platformName', m.platform), m.season, m.date].join(' · ');
    const hasImage = m => /^data:image\/jpeg;base64,/i.test(m.image || '');

    function spotlightCard(m) {
        const card = el('article', 'spot');
        if (hasImage(m)) {
            const shot = el('figure', 'shot');
            const img = el('img'); img.src = m.image; img.alt = t('screenshotAlt'); shot.append(img);
            card.append(shot);
        } else card.classList.add('no-shot');
        const body = el('div', 'spot-body');
        const head = el('div', 'spot-head');
        head.append(badge(m.place, true), el('span', 'ordinal', t('ordinal', m.place)));
        body.append(head, el('h3', null, m.comp), el('p', 'meta', meta(m)));
        const s = story(m);
        if (s) body.append(el('p', 'story', s));
        card.append(body);
        return card;
    }

    function row(m) {
        const r = el('article', 'row');
        const main = el('div', 'row-main');
        const title = el('h3', null, m.comp);
        if (m.featured) title.append(el('span', 'tag', t('spotlightTag')));
        main.append(title, el('p', 'meta', meta(m)));
        const s = story(m);
        if (s) main.append(el('p', 'row-story', s));
        r.append(badge(m.place), main);
        if (hasImage(m)) { const img = el('img', 'thumb'); img.src = m.image; img.alt = t('screenshotAlt'); img.loading = 'lazy'; r.append(img); }
        if (personal.includes(m)) {
            const btn = el('button', 'delete', t('deleteBtn')); btn.type = 'button';
            btn.onclick = async () => {
                if (!user || !confirm(t('confirmDelete'))) return;
                const token = session; btn.disabled = true;
                try { await store.remove(m.id); await refresh(token); }
                catch { if (token === session) { btn.disabled = false; setNotice('deleteFailed'); } }
            };
            r.append(btn);
        }
        return r;
    }

    function render() {
        const key = m => [m.platform, m.season, m.date, m.place, m.comp].join('|');
        const mine = new Set(personal.map(key));
        const all = [...published.filter(m => !mine.has(key(m))), ...personal].filter(m => m && ['TFT', 'JCC'].includes(m.platform) && Number.isInteger(m.place) && m.place >= 1 && m.place <= 8 && typeof m.date === 'string');
        const sf = $('seasonFilter'), prev = sf.value;
        const seasons = [...new Set(all.map(m => m.season))].sort();
        sf.replaceChildren(new Option(t('allSeasons'), ''), ...seasons.map(s => new Option(s, s)));
        if (seasons.includes(prev)) sf.value = prev;
        document.querySelectorAll('[data-platform]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.platform === platform)));

        const rows = all.filter(m => (!sf.value || m.season === sf.value) && (!platform || m.platform === platform))
            .sort((a, b) => b.date.localeCompare(a.date));
        const n = rows.length;
        $('total').textContent = n;
        $('average').textContent = n ? (rows.reduce((s, m) => s + m.place, 0) / n).toFixed(1) : '—';
        $('top4').textContent = n ? Math.round(rows.filter(m => m.place <= 4).length / n * 100) + '%' : '—';
        $('wins').textContent = rows.filter(m => m.place === 1).length;

        const counts = [1, 2, 3, 4, 5, 6, 7, 8].map(p => rows.filter(m => m.place === p).length);
        const max = Math.max(1, ...counts);
        $('distribution').replaceChildren(...counts.map((c, i) => {
            const col = el('div', 'col'); col.dataset.place = i + 1;
            const bar = el('div', 'bar'); bar.style.height = (c / max * 100) + '%';
            const track = el('div', 'track'); track.append(bar);
            col.append(el('span', 'num', c || ''), track, el('span', 'lbl', String(i + 1)));
            col.title = `${t('ordinal', i + 1)}: ${c}`;
            return col;
        }));
        $('distribution').classList.toggle('is-empty', !n);
        const strip = rows.slice(0, 20).map(m => { const b = badge(m.place); b.classList.add('p'); return b; });
        $('placements').replaceChildren(...(strip.length ? strip : [el('p', 'note', t('noData'))]));

        const feature = rows.find(m => m.featured);
        if (feature) $('spotlight').replaceChildren(spotlightCard(feature));
        else {
            const e = el('div', 'spot spot-empty no-shot');
            const body = el('div', 'spot-body');
            body.append(el('h3', null, t('noSpotlight')), el('p', 'note', t('noSpotlightHint')));
            e.append(body);
            $('spotlight').replaceChildren(e);
        }
        $('recent').replaceChildren(...(n ? rows.map(row) : [el('p', 'empty', t('noMatches'))]));
    }

    async function loadPublic() {
        try {
            const r = await fetch('./featured.json', { cache: 'no-store' });
            if (!r.ok) throw Error();
            published = await r.json();
            if (!Array.isArray(published)) throw Error();
        } catch { published = []; setNotice('publicFailed'); }
        applyLanguage();
        document.body.dataset.ready = '1';
    }
    async function refresh(token) {
        if (token !== session) return;
        const version = ++revision;
        const list = await store.list();
        if (token === session && version === revision) { personal = list; render(); }
    }
    function onAuth(next) {
        user = next;
        const token = ++session;
        personal = [];
        form.reset();
        $('editor').hidden = !user;
        setFormNotice(''); setNotice('');
        $('save').disabled = false;
        $('auth').disabled = false;
        $('auth').textContent = t(user ? 'signOut' : 'signIn');
        render();
        if (user) refresh(token).catch(() => { if (token === session) setNotice('privateFailed'); });
    }

    document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
        lang = b.dataset.lang; localStorage.setItem('lang', lang); applyLanguage();
    }));
    document.querySelectorAll('[data-platform]').forEach(b => b.addEventListener('click', () => {
        platform = b.dataset.platform; render();
    }));
    $('seasonFilter').onchange = () => render();
    $('auth').onclick = async () => {
        const btn = $('auth'); btn.disabled = true;
        try { await (user ? store.logout() : store.login()); }
        catch { setNotice('authFailed'); }
        finally { btn.disabled = false; }
    };

    async function jpeg(file) {
        if (!file || !file.size) return '';
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw Error('badImage');
        const url = URL.createObjectURL(file);
        try {
            const img = new Image(); img.src = url; await img.decode();
            const canvas = document.createElement('canvas');
            for (let size = 1600; size >= 100; size = Math.floor(size * .7)) {
                const scale = Math.min(1, size / Math.max(img.width, img.height));
                canvas.width = Math.max(1, Math.round(img.width * scale));
                canvas.height = Math.max(1, Math.round(img.height * scale));
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                for (const quality of [.85, .68, .48]) {
                    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', quality));
                    if (blob?.type === 'image/jpeg' && blob.size <= 180 * 1024) {
                        return await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob); });
                    }
                }
            }
            throw Error('bigImage');
        } finally { URL.revokeObjectURL(url); }
    }

    form.onsubmit = async event => {
        event.preventDefault();
        if (!user || $('save').disabled) return;
        const token = session, e = form.elements;
        const m = { platform: e.platform.value, season: e.season.value.trim(), date: e.date.value, place: Number(e.place.value), comp: e.comp.value.trim(), storyZh: e.storyZh.value.trim(), storyEn: e.storyEn.value.trim(), featured: e.featured.checked, image: '' };
        if (!m.comp || !m.season) { setFormNotice('needFields'); return; }
        let done = false;
        $('save').disabled = true; setFormNotice('saving');
        try {
            m.image = await jpeg(e.image.files[0]);
            if (token !== session) return;
            await store.add(m);
            if (token !== session) return;
            done = true; form.reset();
            await refresh(token);
            if (token === session) setFormNotice('saved');
        } catch (err) {
            if (token === session) setFormNotice(done ? 'savedReload' : (I18N.en[err?.message] ? err.message : 'saveFailed'));
        } finally { if (token === session) $('save').disabled = false; }
    };

    loadPublic();
    if (store) store.subscribeAuth(onAuth); else setNotice('authMissing');
})();
