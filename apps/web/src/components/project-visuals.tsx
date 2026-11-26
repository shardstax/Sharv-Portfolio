const availability = [
  [true, true, false, false, true, true, false],
  [true, false, false, true, true, false, true],
  [false, true, true, false, false, true, true],
];

export function InventoryArtwork() {
  return (
    <div className="inventory-art" aria-hidden="true">
      <div className="radar-art-header"><span>Room availability</span><span>Illustrative data</span></div>
      <div className="inventory-grid">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span key={index}>{day}</span>)}
        {availability.flat().map((available, index) => <i data-available={available} key={index} />)}
      </div>
      <div className="radar-art-footer"><span><i /> Available</span><span>7-day inventory</span></div>
    </div>
  );
}

export const radarBands = ['M0 40 C110 20 150 125 280 82 S420 35 510 85 S630 145 720 72', 'M0 80 C95 62 165 158 280 115 S410 76 515 118 S640 177 720 110', 'M0 118 C112 99 165 194 285 153 S426 108 525 154 S633 214 720 155', 'M0 154 C112 136 165 227 289 190 S430 145 530 190 S633 250 720 194', 'M0 192 C112 174 165 270 294 228 S437 181 542 223 S633 282 720 233', 'M0 230 C112 210 165 305 300 267 S441 215 548 265 S645 310 720 272', 'M0 267 C112 250 167 342 310 305 S451 256 558 305 S650 350 720 311'];

export function RadarArtwork() {
  return (
    <div className="radar-art" aria-hidden="true">
      <div className="radar-art-header"><span>Radar analysis</span><span>Illustrative scene</span></div>
      <svg viewBox="0 0 720 360" preserveAspectRatio="xMidYMid slice" fill="none" focusable="false">
        {radarBands.map(path => <path key={path} d={path} className="radar-band" />)}
        <path className="radar-water" d="M0 200 C130 200 177 98 280 143 S418 243 518 192 S623 153 720 210 L720 270 C609 223 577 238 509 259 S361 229 273 197 S110 266 0 253 Z" />
        <path className="radar-mask" d="M260 141 C310 156 338 176 382 192 L438 204 L416 233 L362 229 L326 210 L277 197 L241 188 Z" />
        <path className="radar-window" d="M237 125 H451 V245 H237 Z" />
      </svg>
      <div className="radar-art-footer"><span><i /> Candidate water extent</span><span>Selected window</span></div>
    </div>
  );
}
