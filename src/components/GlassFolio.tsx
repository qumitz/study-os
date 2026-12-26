import { useId, type CSSProperties } from 'react'

/* Every lamina rotates about the same left-hand spine. The back cover (0°)
   stays on the desk; the front cover and five slightly curved leaves follow. */
const leaves = [-144, -121, -91, -62, -36, -15]

export function GlassFolio() {
  const id = 'folio' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const ref = (name: string) => `url(#${id}-${name})`
  const glyph = <g fill="none" stroke={ref('edge')} strokeWidth="1.15">
    {[40, 30, 20].map(r => <ellipse key={r} cx="86" cy="112" rx={r} ry={r * .52} transform="rotate(-38 86 112)"/>)}
    <path d="M44 151 129 72M38 111h13m-7-7v14m75 4h10"/>
  </g>
  return <div className="folio-field" aria-hidden="true">
    <svg className="folio-defs" width="0" height="0" focusable="false">
      <defs>
        <linearGradient id={id+'-edge'} x1="0" y1="1" x2="1" y2="0" gradientUnits="objectBoundingBox">
          <stop stopColor="#a56947"/><stop offset=".21" stopColor="#ffe0ae"/>
          <stop offset=".4" stopColor="#6b9d9e"/><stop offset=".61" stopColor="#d5faff"/>
          <stop offset=".8" stopColor="#9987af"/><stop offset="1" stopColor="#f2bb88"/>
        </linearGradient>
        <linearGradient id={id+'-glass'} x1="0%" x2="100%" y1="100%" y2="4%">
          <stop stopColor="#78573c" stopOpacity=".89"/><stop offset=".15" stopColor="#414b57" stopOpacity=".76"/>
          <stop offset=".46" stopColor="#171b21" stopOpacity=".79"/><stop offset=".77" stopColor="#394448" stopOpacity=".73"/>
          <stop offset=".93" stopColor="#787087" stopOpacity=".79"/><stop offset="1" stopColor="#d4b08d" stopOpacity=".81"/>
        </linearGradient>
        <linearGradient id={id+'-engraving'}>
          <stop stopColor="#ffba70" stopOpacity=".86"/><stop offset=".38" stopColor="#eed9af" stopOpacity=".26"/>
          <stop offset=".69" stopColor="#8dc4d0" stopOpacity=".62"/><stop offset="1" stopColor="#d3a4da" stopOpacity=".88"/>
        </linearGradient>
        <g id={id+'-leaf'}>
          <path d="M3 3Q65 -1 158 4Q166 4 167 13L167 201Q167 209 159 209Q83 204 3 210Z" fill={ref('glass')} stroke={ref('edge')} strokeWidth="1.8"/>
          <path d="M6 5Q86 1 160 6Q163 7 164 13M164 16v184q0 6-5 6M4 207q80-6 150-1" fill="none" stroke={ref('edge')} strokeOpacity=".8" strokeWidth=".85"/>
          <g fill="none" stroke={ref('engraving')}>
            {Array.from({length: 16}, (_,i) => <path key={i}
              d={`M5 ${196-i*.7} C${45+i*.65} ${193-i*1.8}, ${96-i*1.8} ${93-i*1.9}, 164 ${69-i*3.25}`}
              strokeWidth={i===3||i===12?1.4:.62}/>)}
          </g>
        </g>
      </defs>
    </svg>
    <div className="folio-camera"><div className="folio-body">
      <div className="folio-board folio-backboard">
        <svg viewBox="0 0 170 214" preserveAspectRatio="none" focusable="false"><use href={'#'+id+'-leaf'}/></svg>
      </div>
      {leaves.map((turn,i) => <div className="folio-leaf" key={turn} style={{
        '--turn':turn+'deg','--delay':(205+i*55)+'ms','--z':(6-i)*.7+'px'
      } as CSSProperties}>
        <svg viewBox="0 0 170 214" preserveAspectRatio="none" focusable="false">
          <use href={'#'+id+'-leaf'}/>
          {i===leaves.length-1 && <g fill="none" opacity=".7" stroke={ref('edge')} strokeWidth=".8">
            <path d="M112 23h37m-25 5h25m-25 159h25"/><circle cx="145" cy="182" r="2"/>
          </g>}
        </svg>
      </div>)}
      <div className="folio-board folio-frontboard">
        {['outside','inside'].map(side=><svg key={side} className={'folio-face '+side} viewBox="0 0 170 214" preserveAspectRatio="none" focusable="false">
            <rect x="1" y="1" width="168" height="212" rx="7" fill="#23272b" stroke={ref('edge')} strokeWidth="2"/>
            <rect x="3" y="3" width="164" height="208" rx="5" fill={ref('glass')} stroke={ref('edge')} strokeWidth=".65"/>
            <path d="M11 6v201M14 6v201" stroke={ref('edge')} opacity=".72"/>
            {glyph}
            {side==='outside' ? <g fill="#e7d7bb"><text x="26" y="39" fontFamily="Georgia,serif" fontSize="18">Study OS</text>
              <path d="M26 47h35" stroke="#baa78d"/><text x="27" y="186" fontSize="5.8" letterSpacing="1.6">O P T I C A  /  I</text></g>
              : <path d="M26 33h44m-44 5h23m61 148h29" fill="none" stroke={ref('edge')}/>}
          </svg>)}
      </div>
    </div></div>
  </div>
}
