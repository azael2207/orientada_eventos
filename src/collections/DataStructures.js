export class SerialQueue {
  #tail = Promise.resolve();

  enqueue(task) {
    const result = this.#tail.then(task);
    this.#tail = result.catch(() => {});
    return result;
  }

  drain() {
    return this.#tail;
  }
}

export class RecentStack {
  #items = [];

  push(item) {
    this.#items.push(item);
    if (this.#items.length > 20) this.#items.shift();
  }

  newestFirst() {
    return this.#items.toReversed();
  }
}
