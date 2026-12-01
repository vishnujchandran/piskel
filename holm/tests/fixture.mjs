// Host double used only on loopback / in node:test. Never part of dist/holm.
export function store() {
  let tables = {},
    serial = 0;
  const table = (t) => (tables[t] ||= []);
  const match = (r, q) => Object.entries(q).every(([k, v]) => r[k] === v);
  const tx = {
    find: (t, q, { limit }) => {
      if (!limit || limit > 100) throw Error("Unbounded read");
      return structuredClone(
        table(t)
          .filter((r) => match(r, q))
          .slice(0, limit)
      );
    },
    findOne: (t, q) =>
      structuredClone(table(t).find((r) => match(r, q)) || null),
    count: (t, q) => table(t).filter((r) => match(r, q)).length,
    insert(t, r) {
      const id = String(++serial);
      table(t).push({ ...structuredClone(r), id });
      return id;
    },
    update(t, q, { $set }) {
      table(t)
        .filter((r) => match(r, q))
        .forEach((r) => Object.assign(r, structuredClone($set)));
    },
    delete(t, q) {
      tables[t] = table(t).filter((r) => !match(r, q));
    }
  };
  return {
    ...tx,
    transaction(f) {
      const before = structuredClone(tables);
      try {
        return f(tx);
      } catch (e) {
        tables = before;
        throw e;
      }
    }
  };
}
export function host() {
  const accounts = new Map();
  return (id) => ({
    holm: {
      auth: {
        getMember: () => (id ? { id } : null),
        isLoggedIn: () => !!id,
        getLoginURL: (p) => "/auth/login?redirect=" + encodeURIComponent(p),
        getAccountURL: (p) => "/auth/account?redirect=" + encodeURIComponent(p),
        getLogoutURL: () => "/auth/logout"
      },
      app: {
        get member() {
          if (!id) throw Error("No member");
          if (!accounts.has(id)) accounts.set(id, store());
          return { ds: accounts.get(id) };
        }
      }
    }
  });
}
