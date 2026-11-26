'use client';

import {useEffect} from 'react';
import {usePathname} from 'next/navigation';

export function SectionNavigation(){
 const pathname=usePathname();
 useEffect(()=>{
  if(pathname!=='/')return;
  const scrollToSection=(hash:string,animate:boolean)=>{
   let id:string;
   try{id=decodeURIComponent(hash.slice(1))}catch{return false}
   const section=document.getElementById(id);
   if(!section)return false;
   const heading=section.querySelector('.section-heading, .contact-panel')??section;
   const top=window.scrollY+heading.getBoundingClientRect().top-Math.min(window.innerHeight*.22,180);
   const reduced=document.documentElement.dataset.quietMotion==='true'||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   window.scrollTo({top:Math.max(0,top),behavior:animate&&!reduced?'smooth':'instant'});
   return true;
  };
  const onClick=(event:MouseEvent)=>{
   if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const anchor=(event.target as Element).closest('a');
   if(!anchor||anchor.target||anchor.hasAttribute('download'))return;
   const url=new URL(anchor.href,window.location.href);
   if(url.origin!==window.location.origin||url.pathname!=='/'||!url.hash)return;
   if(scrollToSection(url.hash,true)){event.preventDefault();history.pushState(null,'',url.hash)}
  };
  const onHashChange=()=>{if(location.hash)scrollToSection(location.hash,true)};
  document.addEventListener('click',onClick,true);
  window.addEventListener('hashchange',onHashChange);
  const frame=requestAnimationFrame(()=>{if(location.hash)scrollToSection(location.hash,false)});
  return()=>{document.removeEventListener('click',onClick,true);window.removeEventListener('hashchange',onHashChange);cancelAnimationFrame(frame)};
 },[pathname]);
 return null;
}
