export function disableSeries(id) {
  this.api.setSeriesVisible(id, false);
  return this;
}
