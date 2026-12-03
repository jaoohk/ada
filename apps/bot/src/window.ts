/** Janela deslizante em memória: conta ocorrências por chave dentro de um intervalo. */
export class SlidingWindow {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly windowMs: number,
    private readonly limit: number,
  ) {}

  /** Registra um evento e devolve quantos existem na janela (incluindo este). */
  add(key: string, now = Date.now()): number {
    const cutoff = now - this.windowMs;
    const list = (this.hits.get(key) ?? []).filter((timestamp) => timestamp > cutoff);
    list.push(now);
    this.hits.set(key, list);
    return list.length;
  }

  /** Quantidade atual, sem registrar. */
  count(key: string, now = Date.now()): number {
    const cutoff = now - this.windowMs;
    return (this.hits.get(key) ?? []).filter((timestamp) => timestamp > cutoff).length;
  }

  /** true quando a chave passou do limite na janela. */
  exceeded(key: string, now = Date.now()): boolean {
    return this.count(key, now) > this.limit;
  }

  reset(key: string): void {
    this.hits.delete(key);
  }

  /** Remove chaves sem eventos recentes (chamado periodicamente). */
  prune(now = Date.now()): void {
    const cutoff = now - this.windowMs;
    for (const [key, list] of this.hits) {
      if (list.every((timestamp) => timestamp <= cutoff)) this.hits.delete(key);
    }
  }
}
