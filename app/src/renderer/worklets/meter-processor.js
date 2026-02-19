class MeterProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._frameMs = 20;
    this._lastEmitMs = 0;
  }

  _computeDb(input) {
    if (!input || input.length === 0) return -120;
    let sum = 0;
    for (let i = 0; i < input.length; i += 1) {
      const v = input[i];
      sum += v * v;
    }
    const rms = Math.sqrt(sum / input.length);
    if (rms <= 0) return -120;
    return 20 * Math.log10(rms);
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    const levelDb = this._computeDb(channel);
    this._lastEmitMs += this._frameMs;
    if (this._lastEmitMs >= 100) {
      this.port.postMessage({ type: 'level', level_db: levelDb });
      this._lastEmitMs = 0;
    }
    return true;
  }
}

registerProcessor('meter-processor', MeterProcessor);
