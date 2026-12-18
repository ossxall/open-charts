export function enableSeries(id) {
  this.api.setSeriesVisible(id, true);
  return this;
}
