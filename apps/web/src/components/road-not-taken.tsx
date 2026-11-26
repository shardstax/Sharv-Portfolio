'use client';

import { useEffect, useRef, useState } from 'react';

import { arrive, opening, roadStoryTitle, sceneAt, type Walk } from '@/lib/road-story';
import {
  branchAt, ease, flightAt, frameAt, historyCamera, mergeIntoRoad, nearestRoadProgress, openingTrail, roadFrom, viewBox,
  type Branch, type Point, type Road,
} from '@/lib/road-walk';

type Journey = { road: Road; destination: Walk; release?: Point };

function quietMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.dataset.quietMotion === 'true';
}

export function RoadNotTaken() {
  const exhibit = useRef<HTMLElement>(null);
  const [walk, setWalk] = useState(opening);
  const [journey, setJourney] = useState<Journey | null>(null);
  const [returning, setReturning] = useState<{ from: number; journey?: Journey } | null>(null);
  const [drag, setDrag] = useState<Point | null>(null);
  const [position, setPosition] = useState(0);
  const [panning, setPanning] = useState(false);
  const [lookBack, setLookBack] = useState<{ index: number; type: 'taken' | 'skipped' } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const route = useRef<SVGPathElement>(null);
  const light = useRef<SVGCircleElement>(null);
  const pointer = useRef<{ id: number; mode: 'light' | 'map'; x: number; y: number; position: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const travelling = useRef(false);

  useEffect(() => {
    const element = exhibit.current;
    if (!element) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const track = element.parentElement;
      if (!track) return;
      const distance = track.clientHeight - element.offsetHeight;
      const pinTop = parseFloat(getComputedStyle(element).top) || 0;
      const progress = distance > 0
        ? Math.max(0, Math.min(1, (pinTop - track.getBoundingClientRect().top) / distance))
        : 0;
      element.style.setProperty('--departure', String(progress));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const upper = roadFrom(walk.fork, walk.seed, 'upper');
  const lower = roadFrom(walk.fork, walk.seed, 'lower');
  const aim = drag && branchAt(drag, walk.fork);
  const frame = frameAt(walk.step);
  const reviewing = position < walk.step;
  const viewedStep = Math.round(position);
  const scene = sceneAt(walk, viewedStep);
  const currentScene = sceneAt(walk);
  const camera = historyCamera(walk, position);
  const forwardTip = (upper.hint.tip.x - camera.x + frame.left) / frame.width;
  const firstVisible = Math.max(0, Math.floor(position) - 2);
  const visibleChoices = walk.choices.slice(firstVisible, Math.ceil(position) + 2);
  const reflection = walk.choices[lookBack?.index ?? Math.min(viewedStep, walk.step - 1)];

  useEffect(() => {
    const path = route.current;
    const map = svg.current;
    const dot = light.current;
    if (!journey || !path || !map || !dot) return;

    const duration = quietMotion() ? 0 : journey.release ? 1550 : 1800;
    const distance = path.getTotalLength();
    const sample = (progress: number) => path.getPointAtLength(distance * progress);
    const entry = journey.release ? nearestRoadProgress(journey.release, sample) : undefined;
    const join = sample(entry ?? 0);
    const offset = journey.release ? { x: journey.release.x - join.x, y: journey.release.y - join.y } : { x: 0, y: 0 };
    let requestId = 0;
    let start: number | undefined;
    function tick(now: number) {
      if (!journey || !path || !map || !dot) return;
      start ??= now;
      const elapsed = duration ? Math.min(1, (now - start) / duration) : 1;
      const flight = flightAt(elapsed, journey.destination.step - 1, entry);
      const point = mergeIntoRoad(sample(flight.light), offset, elapsed);
      const cameraPoint = entry === undefined ? point : sample(flight.camera);
      map.setAttribute('viewBox', viewBox(cameraPoint, flight.frame));
      dot.setAttribute('cx', String(point.x));
      dot.setAttribute('cy', String(point.y));
      path.setAttribute('stroke-dashoffset', String(1 - flight.light));
      if (elapsed < 1) requestId = requestAnimationFrame(tick);
      else {
        setWalk(journey.destination);
        setPosition(journey.destination.step);
        setJourney(null);
        travelling.current = false;
      }
    }
    requestId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(requestId);
  }, [journey]);

  useEffect(() => {
    if (!returning) return;
    const { from, journey: nextJourney } = returning;
    const duration = quietMotion() ? 0 : Math.min(850, 350 + (walk.step - from) * 140);
    let requestId = 0;
    let start: number | undefined;
    function tick(now: number) {
      start ??= now;
      const elapsed = duration ? Math.min(1, (now - start) / duration) : 1;
      if (elapsed < 1) {
        setPosition(from + (walk.step - from) * ease(elapsed));
        requestId = requestAnimationFrame(tick);
        return;
      }
      setPosition(walk.step);
      setReturning(null);
      if (nextJourney) setJourney(nextJourney);
      else travelling.current = false;
    }
    requestId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(requestId);
  }, [returning, walk.step]);

  function returnToFork() {
    if (travelling.current) return;
    travelling.current = true;
    setLookBack(null);
    setReturning({ from: position });
    stage.current?.focus({ preventScroll: true });
  }

  function follow(branch: Branch, release?: Point) {
    if (travelling.current) return;
    travelling.current = true;
    pointer.current = null;
    setDrag(null);
    setLookBack(null);
    const road = branch === 'upper' ? upper : lower;
    const next = { road, release, destination: arrive(walk, road, branch, branch === 'upper' ? lower.hint : upper.hint) };
    if (reviewing) setReturning({ from: position, journey: next });
    else setJourney(next);
  }

  function atPointer(event: React.PointerEvent<HTMLDivElement>) {
    const bounds = stage.current?.getBoundingClientRect();
    if (!bounds) return null;
    return {
      x: walk.fork.x - frame.left + (event.clientX - bounds.left) * frame.width / bounds.width,
      y: walk.fork.y - frame.top + (event.clientY - bounds.top) * frame.height / bounds.height,
    };
  }

  function inspect(index: number, type: 'taken' | 'skipped') {
    setLookBack(current => current?.index === index && current.type === type ? null : { index, type });
  }

  function endGesture() {
    if (pointer.current?.mode === 'map' && pointer.current.moved) suppressClick.current = true;
    pointer.current = null;
    setPanning(false);
    setDrag(null);
  }

  const latest = walk.choices.at(-1);
  const dragPath = drag && `M ${walk.fork.x} ${walk.fork.y} Q ${walk.fork.x + 26} ${walk.fork.y} ${drag.x} ${drag.y}`;

  return (
    <section ref={exhibit} className="portfolio-hero-demo alternate-exhibit" id="the-last-transfer" aria-labelledby="alternate-title">
      <div className="alternate-dust" aria-hidden="true">{Array.from({ length: 90 }, (_, i) => <i key={i} style={{
        '--x': `${8 + (i * 37 % 85)}%`, '--y': `${12 + (i * 53 % 76)}%`,
        '--dx': `${(i * 47 % 360) - 180}px`, '--dy': `${-40 - (i * 31 % 220)}px`,
        '--size': `${2 + (i % 5)}px`,
      } as React.CSSProperties} />)}</div>
      <header className="alternate-header" id="road-not-taken">
        <h3 id="alternate-title">{roadStoryTitle}</h3>
      </header>
      <div className="alternate-play-area">
        <div className="alternate-question">
          {!journey && <p className="alternate-prompt" id="alternate-prompt">{scene.prompt}</p>}
        </div>
        <div className="alternate-scene" ref={stage} tabIndex={0} role="group" aria-label="The road"
          aria-describedby={journey || returning ? undefined : 'alternate-prompt alternate-options alternate-instructions'}
          data-step={walk.step} data-travelling={!!(journey || returning)} data-dragging={!!drag}
          data-panning={panning} data-can-pan={!!latest}
          onKeyDown={event => {
            if (travelling.current || pointer.current) return;
            if (event.key === 'Escape' && lookBack) {
              setLookBack(null);
              return;
            }
            if (event.key === 'ArrowLeft' && latest) {
              event.preventDefault();
              const index = Math.max(0, Math.ceil(position) - 1);
              setPosition(index);
              setLookBack(null);
              return;
            }
            if ((event.key === 'ArrowRight' || event.key === 'End') && reviewing) {
              event.preventDefault();
              if (event.key === 'End') returnToFork();
              else setPosition(Math.min(walk.step, Math.floor(position) + 1));
              setLookBack(null);
              return;
            }
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            if (!event.repeat) follow(event.key === 'ArrowUp' ? 'upper' : 'lower');
          }}
          onPointerDown={event => {
            if (travelling.current || event.button !== 0 || !event.isPrimary) return;
            suppressClick.current = false;
            const target = event.target as Element;
            if (target.closest('.alternate-forward')) return;
            const mode = !reviewing && target.closest('.alternate-handle') ? 'light' : 'map';
            if (mode === 'map' && !latest) return;
            pointer.current = { id: event.pointerId, mode, x: event.clientX, y: event.clientY, position, moved: false };
            if (mode === 'map') return;
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            setDrag(walk.fork);
          }}
          onPointerMove={event => {
            const gesture = pointer.current;
            if (gesture?.id !== event.pointerId) return;
            if (gesture.mode === 'light') {
              setDrag(atPointer(event));
              return;
            }
            const dx = event.clientX - gesture.x;
            if (!gesture.moved) {
              if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(event.clientY - gesture.y)) return;
              gesture.moved = true;
              event.currentTarget.setPointerCapture(event.pointerId);
              setPanning(true);
              setLookBack(null);
            }
            if (!latest) return;
            const units = dx * frame.width / event.currentTarget.getBoundingClientRect().width;
            const forkDistance = latest.road.end.x - latest.fork.x;
            setPosition(Math.max(0, Math.min(walk.step, gesture.position - units / forkDistance)));
          }}
          onPointerUp={event => {
            const gesture = pointer.current;
            if (gesture?.id !== event.pointerId) return;
            endGesture();
            if (gesture.mode === 'light') {
              const point = atPointer(event);
              const branch = point && branchAt(point, walk.fork);
              if (branch && point) follow(branch, drag ?? point);
            } else if (gesture.moved) {
              setPosition(current => {
                const nearestFork = Math.round(current);
                return Math.abs(current - nearestFork) < .08 ? nearestFork : current;
              });
            } else if (event.pointerType === 'touch' &&
              Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 6) {
              const target = event.target as Element;
              const forward = target.closest('[data-branch]')?.getAttribute('data-branch');
              if (forward === 'upper' || forward === 'lower') {
                suppressClick.current = true;
                follow(forward);
                return;
              }
              const hit = target.closest('.alternate-past-hit');
              const index = hit?.closest('[data-fork]')?.getAttribute('data-fork');
              const type = hit?.closest('[data-choice]')?.getAttribute('data-choice');
              if (index != null && (type === 'taken' || type === 'skipped')) {
                suppressClick.current = true;
                inspect(Number(index), type);
              }
            }
          }}
          onPointerCancel={endGesture}
          onLostPointerCapture={event => { if (pointer.current?.id === event.pointerId) endGesture(); }}
          onPointerLeave={() => { if (pointer.current?.mode === 'map' && !pointer.current.moved) endGesture(); }}
          onClickCapture={event => {
            if (!suppressClick.current || event.detail === 0) return;
            suppressClick.current = false;
            event.stopPropagation();
          }}
          onContextMenu={event => { if (pointer.current?.mode === 'light') event.preventDefault(); }}>
          <svg ref={svg} viewBox={viewBox(camera, frame)} className="alternate-map" preserveAspectRatio="none" aria-hidden="true">
            {firstVisible === 0 && <g><path className="alternate-halo" d={openingTrail} /><path className="alternate-trail" d={openingTrail} /></g>}
            {visibleChoices.map((choice, offset) => {
              const index = firstVisible + offset;
              const showDots = reviewing || index === walk.step - 1;
              return <g key={index} data-fork={index}>
                <path className="alternate-halo" d={choice.road.path} />
                <path className="alternate-trail" d={choice.road.path} />
                {showDots && (['taken', 'skipped'] as const).map(type => {
                  const branch = type === 'taken' ? choice.road.hint : choice.untaken;
                  return <g key={type} className="alternate-past-branch" data-choice={type}
                    data-active={lookBack?.index === index && lookBack.type === type}>
                    <path className={type === 'taken' ? 'alternate-past-taken' : 'alternate-past'} d={branch.path} />
                    <circle className="alternate-past-end" cx={branch.tip.x} cy={branch.tip.y} r={4.5} />
                    {!journey && <path className="alternate-past-hit" d={branch.path} onClick={() => inspect(index, type)} />}
                  </g>;
                })}
              </g>;
            })}
            {!journey && <g className="alternate-branches" key={walk.step} data-ahead={reviewing}>
              <path className="alternate-hint" data-active={aim === 'upper'} d={upper.hint.path} />
              <path className="alternate-hit" data-branch="upper" d={upper.hint.path} onClick={() => follow('upper')} />
              <path className="alternate-hint" data-active={aim === 'lower'} d={lower.hint.path} />
              <path className="alternate-hit" data-branch="lower" d={lower.hint.path} onClick={() => follow('lower')} />
            </g>}
            {dragPath && <path className="alternate-drag-line" d={dragPath} />}
            {reviewing && <circle className="alternate-travel-light" cx={walk.fork.x} cy={walk.fork.y} r={5} />}
            {journey && <>
              <path className="alternate-travel-guide" d={journey.road.path} />
              <path ref={route} className="alternate-travelling" pathLength={1} strokeDashoffset={1} d={journey.road.path} />
              <circle ref={light} className="alternate-travel-light" cx={journey.release?.x ?? walk.fork.x} cy={journey.release?.y ?? walk.fork.y} r={5} />
            </>}
          </svg>
          {reviewing && !returning && forwardTip > .98 && <button type="button" className="alternate-forward" onClick={returnToFork}>
            Current fork <span aria-hidden="true">→</span>
          </button>}
          {!journey && forwardTip <= .98 && <div className="alternate-scene-copy" aria-hidden="true" data-ahead={reviewing} style={{
            '--fork-position': (walk.fork.x - camera.x + frame.left) / frame.width * 100 + '%',
            '--live-y': (walk.fork.y - camera.y + frame.top) / frame.height * 100 + '%',
          } as React.CSSProperties}>
            <span className="alternate-upper-label" data-branch="upper" onClick={() => follow('upper')}>{currentScene.upper.label}</span>
            <span className="alternate-lower-label" data-branch="lower" onClick={() => follow('lower')}>{currentScene.lower.label}</span>
          </div>}
          {!journey && !reviewing && <span className="alternate-handle" aria-hidden="true" style={{
            left: ((drag?.x ?? walk.fork.x) - walk.fork.x + frame.left) / frame.width * 100 + '%',
            top: ((drag?.y ?? walk.fork.y) - walk.fork.y + frame.top) / frame.height * 100 + '%',
          }} />}
        </div>
      </div>
      <div className="alternate-footer">
        <div aria-live="polite" aria-atomic="true">
          {reflection ? <div className="alternate-story" key={walk.step}>
            {(lookBack || reviewing) && <p className="alternate-reflection-title">
              {lookBack?.type === 'skipped' ? `Passed · ${reflection.skipped}` : `Chose · ${reflection.taken}`}
            </p>}
            {lookBack?.type !== 'skipped' && <p>{reflection.outcome}</p>}
            <p className="alternate-line">You only get to know the life you live.</p>
          </div> : <p className="alternate-opening">The road appears as you move.</p>}
        </div>
        <span className="alternate-sr-only" id="alternate-instructions">
          Press ↑ or ↓ to choose a branch. {latest && 'Use ← and → to review earlier forks. Press End to return to the current fork.'}
        </span>
        <span className="alternate-sr-only" id="alternate-options">Current fork. Up: {currentScene.upper.label}. Down: {currentScene.lower.label}.</span>
      </div>
    </section>
  );
}
