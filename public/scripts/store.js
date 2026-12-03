/* Classic script: the API is available even while config and the SDK load. */
(() => {
  'use strict';
  const listeners = new Set();
  let auth, db, current = null, initialized = false, setupError;
  function notify(user) {
    current = user;
    initialized = true;
    for (const cb of listeners) {
      try { cb(user); } catch (err) { console.error(err); }
    }
  }
  async function config() {
    for (const url of ['/__/firebase/init.json', '/firebase-config.json']) {
      try {
        const response = await fetch(url, {cache: 'no-store'});
        if (!response.ok) continue;
        const data = await response.json();
        if (['projectId','apiKey','authDomain','appId'].every(k => typeof data[k] === 'string' && data[k])) return data;
      } catch { /* Try the static config if Hosting auto-config isn't available. */ }
    }
    throw new Error('Firebase configuration unavailable. Check Hosting or /firebase-config.json.');
  }
  function script(name) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = `https://www.gstatic.com/firebasejs/10.14.1/firebase-${name}-compat.js`;
      el.onload = resolve;
      el.onerror = () => reject(new Error('Firebase SDK unavailable. Check your connection and reload.'));
      document.head.appendChild(el);
    });
  }
  async function connect() {
    const options = await config();
    if (!window.firebase?.initializeApp) await script('app');
    await Promise.all([!window.firebase.auth && script('auth'), !window.firebase.firestore && script('firestore')]);
    const app = window.firebase.initializeApp(options, 'private-match-reports');
    auth = app.auth();
    db = app.firestore();
    await new Promise((resolve, reject) => auth.onAuthStateChanged(user => { notify(user); resolve(); }, reject));
  }
  function showError(err) {
    setupError = err; notify(null);
    function render() {
      const note = document.createElement('p');
      note.setAttribute('role', 'alert');
      note.textContent = `Private match storage unavailable: ${err.message}`;
      document.body.appendChild(note);
    }
    if (document.body) render(); else document.addEventListener('DOMContentLoaded', render, {once:true});
  }
  const ready = connect().catch(showError);
  async function requireReady() { await ready; if (setupError) throw setupError; }
  async function matches() {
    await requireReady();
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sign in to access your private matches.');
    return db.collection(`users/${uid}/matches`);
  }
  function validate(m) {
    const fields = ['platform','season','date','place','comp','storyZh','storyEn','image','featured'];
    const text = (key, max) => typeof m[key] === 'string' && m[key].length <= max;
    if (!m || Object.keys(m).length !== fields.length || !fields.every(k => Object.hasOwn(m,k)) ||
        !['TFT','JCC'].includes(m.platform) || !text('season',120) || !text('comp',500) ||
        !text('storyZh',20000) || !text('storyEn',20000) || !Number.isInteger(m.place) || m.place < 1 || m.place > 8 ||
        typeof m.date !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(m.date) ||
        typeof m.featured !== 'boolean' || !text('image',250000) ||
        (m.image !== '' && !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(m.image))) {
      throw new Error('Invalid match fields, placement, date, text length, or JPEG image.');
    }
  }
  window.reportStore = Object.freeze({
    subscribeAuth(cb) {
      listeners.add(cb);
      if (initialized) cb(current);
      return () => listeners.delete(cb);
    },
    async login() { await requireReady(); return (await auth.signInWithPopup(new window.firebase.auth.GoogleAuthProvider())).user; },
    async logout() { await requireReady(); await auth.signOut(); },
    async list() {
      const collection = await matches();
      const snapshot = await collection.get({source:'server'});
      return snapshot.docs.map(doc => ({...doc.data(), id:doc.id}));
    },
    async add(match) { const collection = await matches(); validate(match); return (await collection.add(match)).id; },
    async remove(id) {
      if (typeof id !== 'string' || !/^[\w-]{1,128}$/.test(id)) throw new Error('Invalid match ID.');
      await (await matches()).doc(id).delete();
    }
  });
})();
