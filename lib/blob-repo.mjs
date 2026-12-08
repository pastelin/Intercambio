// Immutable, contiguous snapshots. Only one writer can create a given version.
// No mutable head pointer, lock expiry, or last-write-wins updates.
export function blobRepo(store) {
  const key = version => `state/v${version}`;
  const get = version => store.get(key(version), {type:'json', consistency:'strong'});
  return {
    async read() {
      let low = 0, high = 1, payload = {};
      for (;;) {
        const data = await get(high);
        if (data === null) break;
        low = high; payload = data; high *= 2;
        if (!Number.isSafeInteger(high)) throw new Error('Version limit');
      }
      while (high - low > 1) {
        const mid = low + Math.floor((high - low) / 2);
        const data = await get(mid);
        if (data === null) high = mid;
        else { low = mid; payload = data; }
      }
      return {version:low,payload};
    },
    async write(version,payload) {
      const {modified} = await store.setJSON(key(version+1),payload,{onlyIfNew:true});
      if (typeof modified !== 'boolean') throw new Error('Unexpected storage result');
      return modified;
    }
  };
}
