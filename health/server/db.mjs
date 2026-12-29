// A small document store: get, set, patch, del, list and tx. Firestore in production, memory in the sandbox and tests.
// Inside tx, every read comes before the first write. Firestore requires it, and the memory store enforces it.

export async function openFirestore(account) {
  const { Firestore } = await import('@google-cloud/firestore');
  const fs = new Firestore({ projectId: account.project_id, credentials: { client_email: account.client_email, private_key: account.private_key }, preferRest: true, ignoreUndefinedProperties: true });
  return wrapFirestore(fs);
}
export function wrapFirestore(fs) {
  const one = (s) => (s.exists ? s.data() : null); const many = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
  return {
    get: async (p) => one(await fs.doc(p).get()), list: async (c) => many(await fs.collection(c).get()),
    set: async (p, v) => { await fs.doc(p).set(v); }, del: async (p) => { await fs.doc(p).delete(); },
    /** Changes top-level fields of a document that exists. Does nothing if it is gone. */
    patch: async (p, v) => { try { await fs.doc(p).update(v); } catch (e) { if (e.code !== 5) throw e; } },
    tx: (fn) => fs.runTransaction((t) => fn({ get: async (p) => one(await t.get(fs.doc(p))), list: async (c) => many(await t.get(fs.collection(c))), set: (p, v) => { t.set(fs.doc(p), v); }, del: (p) => { t.delete(fs.doc(p)); } })),
    close: () => fs.terminate(),
  };
}

export function openMemory() {
  const docs = new Map(); let queue = Promise.resolve();
  const get = (p) => (docs.has(p) ? structuredClone(docs.get(p)) : null);
  const list = (c) => [...docs.keys()].filter((k) => k.startsWith(`${c}/`) && !k.slice(c.length + 1).includes('/')).sort().map((k) => ({ id: k.slice(c.length + 1), ...get(k) }));
  const set = (p, v) => { if (p.split('/').length % 2) throw new Error(`Not a document path: ${p}`); docs.set(p, JSON.parse(JSON.stringify(v))); };
  return {
    get: async (p) => get(p), list: async (c) => list(c), set: async (p, v) => set(p, v), del: async (p) => { docs.delete(p); },
    patch: async (p, v) => { if (docs.has(p)) set(p, { ...get(p), ...v }); },
    tx(fn) {
      const run = async () => {
        const writes = []; const read = (f) => async (p) => { if (writes.length) throw new Error('Read after write in a transaction'); return f(p); };
        const r = await fn({ get: read(get), list: read(list), set: (p, v) => { writes.push(() => set(p, v)); }, del: (p) => { writes.push(() => docs.delete(p)); } });
        writes.forEach((w) => w()); return r;
      };
      const next = queue.then(run, run); queue = next.catch(() => {}); return next;
    },
    close: async () => {},
  };
}
