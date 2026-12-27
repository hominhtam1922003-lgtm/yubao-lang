/** Coalesce selected-book warm-up and open requests without changing immutable
 * corpus verification. Consumers own their lifecycle; the shared request only
 * loads the cache, never installs a view or stores learner state. */
export function createCorpusRequestPool<K, V>(
  cache: ReadonlyMap<K, V>,
  load: (key: K) => Promise<V>,
): (key: K) => Promise<V> {
  const inFlight = new Map<K, Promise<V>>();
  return (key: K) => {
    const cached = cache.get(key);
    if (cached !== undefined) return Promise.resolve(cached);
    const previous = inFlight.get(key);
    if (previous) return previous;
    // Defer the loader to a microtask so even a synchronous throw is shared
    // and cannot strand an in-flight key.
    const pending: Promise<V> = Promise.resolve().then(() => load(key)).finally(() => {
      if (inFlight.get(key) === pending) inFlight.delete(key);
    });
    inFlight.set(key, pending);
    return pending;
  };
}
