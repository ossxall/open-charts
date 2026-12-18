export function removeSeries(id) {
  this._series.get(id)?.destroy();
  return this;
}
