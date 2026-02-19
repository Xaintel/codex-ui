class VadProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._thresholdDb = -45;
    this._frameMs = 20;
    this._activeMs = 0;
    this._lastLevelDb = -120;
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
    this._lastLevelDb = levelDb;
    if (levelDb > this._thresholdDb) {
      this._activeMs += this._frameMs;
    } else {
      this._activeMs = 0;
    }

    this._lastEmitMs += this._frameMs;
    if (this._lastEmitMs >= 100) {
      this.port.postMessage({
        type: 'level',
        level_db: this._lastLevelDb,
        active_ms: this._activeMs
      });
      this._lastEmitMs = 0;
    }

    if (this._activeMs === 120) {
      this.port.postMessage({ type: 'vad', active: true, active_ms: this._activeMs });
    }
    return true;
  }
}

registerProcessor('vad-processor', VadProcessor);
