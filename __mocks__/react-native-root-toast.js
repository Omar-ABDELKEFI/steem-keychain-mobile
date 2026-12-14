export default class Toast {
  static show = jest.fn();
  static hide = jest.fn();
  static durations = {
    LONG: 3500,
    SHORT: 2000,
  };
  static positions = {
    TOP: 20,
    BOTTOM: -20,
    CENTER: 0,
  };
}
