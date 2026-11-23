'use client';
import {useMemo,useState} from 'react';
import Link from 'next/link';
import type {ConstellationGraph} from '@/lib/types';
export function Constellation({graph}:{graph:ConstellationGraph}){
 const [selected,setSelected]=useState(graph.nodes[0]?.id??'');
 const node=graph.nodes.find(n=>n.id===selected)??graph.nodes[0];
 const byId=useMemo(()=>new Map(graph.nodes.map(n=>[n.id,n])),[graph.nodes]);
 const connected=graph.edges.filter(e=>e.includes(node?.id??'')).map(e=>e[0]===node?.id?e[1]:e[0]);
 const neighbors=new Set(connected);
 return <div className="constellation constellation-mesh">
  <div className="graph mesh-canvas" aria-label="Interactive engineering relationship mesh">
   <div className="mesh-rings" aria-hidden="true"/><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{graph.edges.map(([a,b],i)=>{const from=byId.get(a),to=byId.get(b);if(!from||!to)return null;const active=a===node?.id||b===node?.id;return <g key={a+'-'+b}><line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className={active?'mesh-edge active':'mesh-edge'} style={{animationDelay:(i%9)*.12+'s'}}/><circle className={active?'mesh-pulse active':'mesh-pulse'} r=".65"><animateMotion dur={(7+i%6)+'s'} repeatCount="indefinite" path={`M ${from.x} ${from.y} L ${to.x} ${to.y}`}/></circle></g>})}</svg>
   {graph.nodes.map((n,i)=><button key={n.id} style={{left:n.x+'%',top:n.y+'%','--node-delay':(i*.13)+'s'} as React.CSSProperties} className={'graph-node mesh-node '+n.type+' '+(n.id===node?.id?'selected ':'')+(neighbors.has(n.id)?'connected':'')} onClick={()=>setSelected(n.id)} aria-pressed={n.id===node?.id} aria-label={`${n.type}: ${n.label}`}><span className="node-orb"><i/></span><span className="node-label">{n.label}</span></button>)}
  </div>
  <div className="graph-list" aria-label="Select an item in the engineering mesh">{graph.nodes.map(n=><button key={n.id} onClick={()=>setSelected(n.id)} aria-pressed={n.id===node?.id}>{n.label}</button>)}</div>
  {node&&<aside className="graph-detail mesh-detail" aria-live="polite"><span className={'eyebrow mesh-type '+node.type}>{node.type==='technology'?'Skill':node.type}</span><h3>{node.label}</h3><p>{node.description}</p><div className="detail-divider"><span className="small-label">CONNECTED IN THE WORK</span><div className="chips">{connected.map(id=>{const item=byId.get(id);return item?<button className="chip" key={id} onClick={()=>setSelected(id)}>{item.label}</button>:null})}</div></div>{node.href&&<Link className="text-link" href={node.href}>Explore case study ?</Link>}</aside>}
  <div className="graph-legend"><span><i className="legend-project"/> Projects</span><span><i/> Skills</span><span><i className="legend-experience"/> Experience</span><span className="legend-hint">Select a node; follow its real skill connections ?</span></div>
 </div>
}
