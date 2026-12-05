import { useEffect, useRef, useState } from 'preact/hooks';
import type { SaveData } from '../save/save';
import { spriteUrls } from '../sprites/registry';
import { locomotionOf, speciesName, SPECIES_SEED, spriteScale } from '../data/pokedex';
import { game } from '../game';
import {
  bobOffset,
  createAgent,
  flapSquash,
  gaitBob,
  gaitFacing,
  gaitBank,
  gaitLegs,
  gaitSquash,
  mulberry32,
  gaitMicroPose,
  gaitMicroSquash,
  hopperStretch,
  PROFILE_SPECS,
  SCENE_ZONES,
  stepAgent,
  WALK_MIN_STEP_PERIOD,
  type Agent,
  type LocomotionProfile,
} from '../systems/locomotion';
import { updateSpriteView, type SpriteView } from '../systems/facing';
import { animatedSpriteUrl, markShowdownMissing, staticSpriteUrl } from '../sprites/fallback';
import { MOOD_ICON, moodOf } from '../systems/mood';
import { goItemUrl, goTypeIconUrl } from '../sprites/go';
import { typeColor } from '../systems/cinematics';
import { movementPersonality } from '../systems/personality';
import { stepZoom, zoomLabel } from '../systems/zoom';
import {
  lingerDuration,
  nextVisitorDelay,
  pickVisitor,
  visitorLevel,
  VISITOR_MAX,
} from '../systems/visitors';
import { pickTrapSpecies, trapDelay, trapPressure, trapSpot, TRAP_STAY_MS } from '../systems/trap';
import {
  makeCombatant,
  strikeDamage,
  wildCaptureChance,
  type BattleCombatant,
} from '../systems/battle';
import { activeDuo, huntRoute } from '../systems/hunt';
import { habitatAnchor, habitatById, habitatUnlocked, pickEncounter } from '../systems/habitats';
import { pickLegendaryEncounter, pityDue } from '../systems/pity';
import { canonClassificationLabel } from '../data/legendaries';
import { HuntDock } from './HuntDock';

const PITY_LINGER_SECONDS = 600;

interface ResidentView {
  speciesId: number;
  level: number;
  shiny: boolean;
  profile: LocomotionProfile;
  hunger: number;
  happiness: number;
}

interface VisitorView extends ResidentView {
  id: number;
  pity: boolean;
}

interface AgentVisual {
  agent: Agent;
  view: SpriteView;
  viewAcc: number;
  prevLegDir: number;
  prevMode: string;
}

interface TrapView {
  x: number;
  y: number;
  speciesId: number;
  level: number;
  spawnAt: number;
}

interface EngagementView {
  wildId: number;
  hp: number;
  maxHp: number;
  phase: 'chase' | 'fight' | 'rest' | 'throw';
}

interface EngagementRuntime {
  wildId: number;
  combatant: BattleCombatant;
  phase: 'chase' | 'fight' | 'rest' | 'throw';
  nextAct: number;
  attackerIndex: number;
}

interface VisitorRuntime extends AgentVisual {
  id: number;
  profile: LocomotionProfile;
  speciesId: number;
  shiny: boolean;
  leaving: boolean;
  leaveAt: number;
  exitX: number;
}

export function SanctuaryScene({ save }: { save: SaveData }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wrappersRef = useRef<(HTMLDivElement | null)[]>([]);
  const spritesRef = useRef<(HTMLImageElement | null)[]>([]);
  const legsRef = useRef<(HTMLImageElement | null)[]>([]);
  const shadowsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const moodsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const agentsRef = useRef<Agent[]>([]);
  const contentRef = useRef<HTMLDivElement>(null);
  const zoomBadgeRef = useRef<HTMLSpanElement>(null);
  const zoomRef = useRef(1);
  const sizeRef = useRef({ width: 0, height: 0 });
  const [hour] = useState(() => new Date().getHours());
  const isNight = hour >= 20 || hour < 6;
  const [visitors, setVisitors] = useState<VisitorView[]>([]);
  const visitorsRef = useRef<VisitorView[]>([]);
  const visitorRuntimesRef = useRef<Map<number, VisitorRuntime>>(new Map());
  const visitorWrappersRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const visitorSpritesRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const visitorLegsRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const visitorShadowsRef = useRef<Map<number, HTMLSpanElement>>(new Map());
  const nextVisitorIdRef = useRef(1);
  const nextSpawnAtRef = useRef(0);
  const nextTrapAtRef = useRef(0);
  const trapRef = useRef<TrapView | null>(null);
  const [trap, setTrap] = useState<TrapView | null>(null);
  const trainerRef = useRef<HTMLDivElement | null>(null);
  const trainerTagRef = useRef<HTMLSpanElement | null>(null);
  const trainerStateRef = useRef({ x: 50, y: 64, tx: 50, ty: 64, facing: 1, moving: false });
  const followerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const followerStateRef = useRef([
    { x: 46, y: 66, facing: 1 },
    { x: 54, y: 66, facing: 1 },
  ]);
  const trapPressureRef = useRef(0);
  useEffect(() => {
    trapPressureRef.current = trapPressure(save.dex.caught.length);
  }, [save.dex.caught.length]);

  const routeRef = useRef(huntRoute(save));
  useEffect(() => {
    const next = huntRoute(save);
    if (routeRef.current === next) return;
    routeRef.current = next;
    const content = contentRef.current;
    const width = content?.offsetWidth ?? 0;
    const height = content?.offsetHeight ?? 0;
    const st = trainerStateRef.current;
    if (content) {
      spawnDust(
        content,
        Math.round((st.x / 100) * width),
        Math.round((st.y / 100) * height),
        0,
        true,
      );
    }
    const anchor = habitatAnchor(next);
    st.x = anchor.x;
    st.y = anchor.y;
    st.tx = anchor.x;
    st.ty = anchor.y;
    st.moving = false;
    followerStateRef.current.forEach((f, i) => {
      f.x = anchor.x + (i === 0 ? -3.5 : 3.5);
      f.y = anchor.y + 2;
    });
    engagementRef.current = null;
    setEngagement(null);
    if (content) {
      spawnDust(
        content,
        Math.round((anchor.x / 100) * width),
        Math.round((anchor.y / 100) * height),
        0,
        true,
      );
    }
  }, [save.huntRoute]);

  const huntDuo = activeDuo(save)
    .map((index) => save.residents[index])
    .filter((r): r is NonNullable<typeof r> => Boolean(r));
  const huntDuoRef = useRef(huntDuo);
  huntDuoRef.current = huntDuo;

  const huntPityCarryRef = useRef(0);
  const [engagement, setEngagement] = useState<EngagementView | null>(null);
  const engagementRef = useRef<EngagementRuntime | null>(null);
  const [watchHunt, setWatchHunt] = useState(false);
  const watchRef = useRef(false);
  watchRef.current = watchHunt;
  const watchWanderAtRef = useRef(0);
  const pityDueRef = useRef(false);
  const leadLevelRef = useRef(10);
  pityDueRef.current = pityDue(save);
  const huntRouteRef = useRef('meadow');
  huntRouteRef.current = huntRoute(save);
  const caughtCountRef = useRef(0);
  caughtCountRef.current = save.dex.caught.length;
  const pityLeadIndex = save.party[0];
  leadLevelRef.current =
    (pityLeadIndex !== undefined ? save.residents[pityLeadIndex]?.level : undefined) ??
    save.residents[0]?.level ??
    10;

  const residents: ResidentView[] = save.residents.map((r) => ({
    speciesId: r.speciesId,
    level: r.level,
    shiny: r.shiny,
    profile: locomotionOf(r.speciesId),
    hunger: r.hunger,
    happiness: r.happiness,
  }));
  const residentStatsRef = useRef<{ hunger: number; happiness: number }[]>([]);
  residentStatsRef.current = residents.map((r) => ({ hunger: r.hunger, happiness: r.happiness }));
  const residentKey = residents.map((r) => `${r.speciesId}`).join(',');

  const beginEngagement = (visitor: VisitorView) => {
    if (engagementRef.current) return;
    const rt = visitorRuntimesRef.current.get(visitor.id);
    if (!rt || rt.leaving) return;
    const combatant = makeCombatant(visitor.speciesId, visitor.level, visitor.shiny);
    if (visitor.pity) combatant.guaranteedCapture = true;
    engagementRef.current = {
      wildId: visitor.id,
      combatant,
      phase: 'chase',
      nextAct: 0,
      attackerIndex: 0,
    };
    const st = trainerStateRef.current;
    st.tx = rt.agent.x;
    st.ty = rt.agent.y;
    setEngagement({ wildId: visitor.id, hp: combatant.hp, maxHp: combatant.maxHp, phase: 'chase' });
  };

  const encounterVisitor = (visitor: VisitorView) => {
    if (huntDuoRef.current.length > 0) {
      beginEngagement(visitor);
      return;
    }
    if (!game.startWildEncounter(visitor.speciesId, visitor.level, visitor.shiny, visitor.pity))
      return;
    visitorsRef.current = visitorsRef.current.filter((v) => v.id !== visitor.id);
    visitorRuntimesRef.current.delete(visitor.id);
    setVisitors(visitorsRef.current);
  };

  const throwHuntBall = (
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    width: number,
    height: number,
  ) => {
    const content = contentRef.current;
    if (!content) return;
    const fx = (fromX / 100) * width;
    const fy = (fromY / 100) * height - 26;
    const tx = (toX / 100) * width;
    const ty = (toY / 100) * height - 10;
    const ball = document.createElement('div');
    ball.className = 'hunt-ball';
    ball.style.left = `${fx}px`;
    ball.style.top = `${fy}px`;
    ball.style.setProperty('--tx', `${tx - fx}px`);
    ball.style.setProperty('--ty', `${ty - fy}px`);
    content.appendChild(ball);
    window.setTimeout(() => ball.remove(), 760);
  };

  const burstHuntStars = (x: number, y: number, width: number, height: number) => {
    const content = contentRef.current;
    if (!content) return;
    const px = Math.round((x / 100) * width);
    const py = Math.round((y / 100) * height);
    for (let i = 0; i < 6; i++) {
      const star = document.createElement('span');
      star.className = 'hunt-star';
      star.textContent = '★';
      star.style.left = `${px}px`;
      star.style.top = `${py}px`;
      star.style.setProperty('--kick', `${(i - 2.5) * 15}px`);
      star.style.setProperty('--rise', `${-32 - ((i * 13) % 26)}px`);
      content.appendChild(star);
      window.setTimeout(() => star.remove(), 900);
    }
  };

  const flashClass = (el: HTMLElement | null, cls: string, ms: number) => {
    if (!el) return;
    const img = el.querySelector('img');
    if (!img) return;
    img.classList.remove(cls);
    void img.offsetWidth;
    img.classList.add(cls);
    window.setTimeout(() => img.classList.remove(cls), ms);
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const measure = () => {
      const rect = container.getBoundingClientRect();
      sizeRef.current = { width: rect.width, height: rect.height };
    };
    measure();
    window.addEventListener('resize', measure);

    const applyZoom = () => {
      const content = contentRef.current;
      const badge = zoomBadgeRef.current;
      if (content) content.style.transform = `scale(${zoomRef.current})`;
      if (badge) badge.textContent = zoomLabel(zoomRef.current);
    };
    applyZoom();

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const next = stepZoom(zoomRef.current, e.deltaY);
      if (next === zoomRef.current) return;
      zoomRef.current = next;
      applyZoom();
    };
    container.addEventListener('wheel', onWheel, { passive: false });

    const onSceneClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('button, .hunt-dock, .mood-bubble, .visitor-tag, .type-badge')) return;
      const rect = container.getBoundingClientRect();
      const zoom = zoomRef.current;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const wx = (e.clientX - cx) / zoom + rect.width / 2;
      const wy = (e.clientY - cy) / zoom + rect.height / 2;
      const st = trainerStateRef.current;
      st.tx = Math.min(SCENE_ZONES.maxX, Math.max(SCENE_ZONES.minX + 2, (wx / rect.width) * 100));
      st.ty = Math.min(
        SCENE_ZONES.groundMaxY,
        Math.max(SCENE_ZONES.groundMinY, (wy / rect.height) * 100),
      );
    };
    container.addEventListener('click', onSceneClick);

    const rng = mulberry32(0x504b45 << (residents.length + 1));
    const residentsRt: AgentVisual[] = residents.map((r) => ({
      agent: createAgent(r.profile, SCENE_ZONES, rng, movementPersonality(r.speciesId)),
      view: 'front',
      viewAcc: 0,
      prevLegDir: 1,
      prevMode: 'idle',
    }));
    agentsRef.current = residentsRt.map((rt) => rt.agent);

    for (const r of residents) {
      for (const spriteView of ['front', 'back'] as const) {
        const pre = new Image();
        pre.onerror = () => markShowdownMissing(r.speciesId, r.shiny, spriteView);
        pre.src = spriteUrls.showdownView(r.speciesId, r.shiny, spriteView);
      }
    }

    nextSpawnAtRef.current = performance.now() + nextVisitorDelay(rng, true) * 1000;
    nextTrapAtRef.current =
      performance.now() + trapDelay(rng, true, trapPressureRef.current) * 1000;

    const despawn = (id: number) => {
      visitorsRef.current = visitorsRef.current.filter((v) => v.id !== id);
      visitorRuntimesRef.current.delete(id);
      setVisitors(visitorsRef.current);
    };

    const spawnVisitor = (now: number) => {
      const usePity = pityDueRef.current;
      const pityPick = usePity ? pickLegendaryEncounter(rng, leadLevelRef.current) : null;
      let speciesId: number;
      let level: number;
      let shiny: boolean;
      if (pityPick) {
        speciesId = pityPick.speciesId;
        level = pityPick.level;
        shiny = pityPick.shiny;
      } else {
        const route = habitatById(huntRouteRef.current);
        if (route && habitatUnlocked(route, caughtCountRef.current)) {
          const wild = pickEncounter(route, rng);
          speciesId = wild.speciesId;
          level = wild.level;
          shiny = wild.shiny;
        } else {
          const wild = pickVisitor(rng);
          speciesId = wild.speciesId;
          level = visitorLevel(rng);
          shiny = wild.shiny;
        }
      }
      const id = nextVisitorIdRef.current++;
      const profile = locomotionOf(speciesId);
      const agent = createAgent(profile, SCENE_ZONES, rng, movementPersonality(speciesId));
      if (profile === 'walker') {
        const fromLeft = rng() < 0.5;
        agent.x = fromLeft ? SCENE_ZONES.minX + 2 : SCENE_ZONES.maxX - 2;
        agent.y =
          SCENE_ZONES.groundMinY + rng() * (SCENE_ZONES.groundMaxY - SCENE_ZONES.groundMinY);
        agent.facing = fromLeft ? 1 : -1;
        agent.mode = 'move';
        agent.goal = {
          x: fromLeft ? agent.x + 18 + rng() * 20 : agent.x - 18 - rng() * 20,
          y: agent.y,
        };
        agent.timer = 0;
      }
      visitorRuntimesRef.current.set(id, {
        agent,
        view: 'front',
        viewAcc: 0,
        prevLegDir: 1,
        prevMode: 'idle',
        id,
        profile,
        speciesId,
        shiny,
        leaving: false,
        leaveAt: now + (usePity ? PITY_LINGER_SECONDS : lingerDuration(rng)) * 1000,
        exitX: 0,
      });
      visitorsRef.current = [
        ...visitorsRef.current,
        {
          id,
          speciesId,
          level,
          shiny,
          profile,
          hunger: 100,
          happiness: 70,
          pity: usePity,
        },
      ];
      setVisitors(visitorsRef.current);
      for (const spriteView of ['front', 'back'] as const) {
        const pre = new Image();
        pre.onerror = () => markShowdownMissing(speciesId, shiny, spriteView);
        pre.src = spriteUrls.showdownView(speciesId, shiny, spriteView);
      }
      const content = contentRef.current;
      if (content) spawnFloater(content, `Wild ${speciesName(speciesId)}!`, false);
      nextSpawnAtRef.current = now + nextVisitorDelay(rng) * 1000;
    };

    const beginLeaving = (rt: VisitorRuntime) => {
      rt.leaving = true;
      if (rt.profile === 'walker') {
        const midX = (SCENE_ZONES.minX + SCENE_ZONES.maxX) / 2;
        rt.exitX = rt.agent.x < midX ? SCENE_ZONES.minX - 8 : SCENE_ZONES.maxX + 8;
      } else {
        rt.leaveAt = performance.now() + 900;
      }
    };

    const stepVisitorExit = (rt: VisitorRuntime, dt: number): boolean => {
      const agent = rt.agent;
      agent.mode = 'move';
      agent.stepping = true;
      agent.stepT += dt;
      const dir = rt.exitX > agent.x ? 1 : -1;
      agent.vx = dir * PROFILE_SPECS.walker.maxSpeed * 1.6;
      agent.vy = 0;
      agent.x += agent.vx * dt;
      agent.strideAcc += Math.abs(agent.vx) * dt;
      if (agent.strideAcc >= agent.stride && agent.stepT >= WALK_MIN_STEP_PERIOD) {
        agent.strideAcc = 0;
        agent.stepT = 0;
        agent.legDir = agent.legDir === 1 ? -1 : 1;
      }
      if (Math.abs(agent.vx) > 0.2) agent.facing = agent.vx > 0 ? 1 : -1;
      return agent.x <= SCENE_ZONES.minX - 5 || agent.x >= SCENE_ZONES.maxX + 5;
    };

    const animateAgent = (
      rt: AgentVisual,
      profile: LocomotionProfile,
      speciesId: number,
      shiny: boolean,
      wrapper: HTMLDivElement,
      img: HTMLImageElement,
      legs: HTMLImageElement | null,
      shadow: HTMLSpanElement | null,
      dt: number,
      t: number,
      width: number,
      height: number,
    ): void => {
      const wasMode = rt.prevMode;
      rt.prevMode = rt.agent.mode;
      const viewState = updateSpriteView(rt.view, rt.agent.vx, rt.agent.vy, rt.viewAcc, dt);
      rt.view = viewState.view;
      rt.viewAcc = viewState.acc;
      const wantSrc = animatedSpriteUrl(speciesId, shiny, viewState.view);
      if (img.getAttribute('src') !== wantSrc) img.setAttribute('src', wantSrc);
      img.onerror = () => {
        markShowdownMissing(speciesId, shiny, viewState.view);
        const fallbackSrc = staticSpriteUrl(speciesId, shiny);
        if (img.getAttribute('src') !== fallbackSrc) img.setAttribute('src', fallbackSrc);
      };
      const walker = profile === 'walker';
      const swimmer = profile === 'swimmer';
      const bob = walker || swimmer ? gaitBob(rt.agent) : bobOffset(profile, t);
      const px = Math.round((rt.agent.x / 100) * width);
      const py = Math.round(((rt.agent.y + bob) / 100) * height);
      const scale = spriteScale(speciesId);
      wrapper.style.transform = `translate(${px}px, ${py}px) scale(${scale.toFixed(3)})`;
      const breathe =
        rt.agent.stepping && rt.agent.mode === 'move' ? 1 : 1 + 0.012 * Math.sin(t * 2.1);
      const microPose = gaitMicroPose(rt.agent);
      const microTf =
        microPose.rot !== 0 || microPose.dip !== 0
          ? ` rotate(${microPose.rot.toFixed(2)}deg) translate(0, ${microPose.dip.toFixed(2)}px)`
          : '';
      const content = contentRef.current;
      if (walker) {
        const facing = gaitFacing(rt.agent);
        const squash = gaitSquash(rt.agent) * breathe * gaitMicroSquash(rt.agent);
        const widen = 1 + (1 - squash) * 0.5;
        const leg = gaitLegs(rt.agent);
        const bodyTf = `scale(${(facing * widen).toFixed(3)}, ${squash.toFixed(3)}) translateX(${leg.bodyX.toFixed(2)}px)${microTf}`;
        img.style.transform = bodyTf;
        if (legs) {
          legs.style.transform = `${bodyTf} translateX(${leg.legsX.toFixed(2)}px) skewX(${leg.skew.toFixed(2)}deg)`;
          if (legs.getAttribute('src') !== wantSrc) legs.setAttribute('src', wantSrc);
          legs.onerror = () => {
            const fallbackSrc = staticSpriteUrl(speciesId, shiny);
            if (legs.getAttribute('src') !== fallbackSrc) legs.setAttribute('src', fallbackSrc);
          };
        }
        if (shadow) {
          shadow.style.opacity = (0.3 + bob * 0.12).toFixed(3);
          shadow.style.transform = `scale(${(1 + bob * 0.08).toFixed(3)})`;
        }
        if (
          content &&
          rt.agent.stepping &&
          rt.agent.mode === 'move' &&
          rt.prevLegDir !== rt.agent.legDir
        ) {
          const kick = -rt.agent.facing * (5 + Math.random() * 3);
          spawnDust(content, px, Math.round((rt.agent.y / 100) * height), Math.round(kick));
        }
      } else {
        const flap = flapSquash(profile, t);
        const paddle = swimmer ? gaitLegs(rt.agent) : null;
        const tilt = paddle ? ` skewX(${(paddle.skew * 0.45).toFixed(2)}deg)` : '';
        const bank = profile === 'flyer' ? gaitBank(rt.agent) : 0;
        const bankTf = bank ? ` rotate(${bank.toFixed(2)}deg)` : '';
        const stretch = profile === 'hopper' ? hopperStretch(rt.agent) : 1;
        img.style.transform = `scale(${gaitFacing(rt.agent).toFixed(3)}, ${(breathe * flap * stretch * gaitMicroSquash(rt.agent)).toFixed(3)})${tilt}${bankTf}${microTf}`;
        if (
          content &&
          profile === 'hopper' &&
          wasMode === 'hop-air' &&
          rt.agent.mode !== 'hop-air'
        ) {
          spawnDust(content, px, Math.round((rt.agent.y / 100) * height), 0, true);
        }
        if (content && swimmer) {
          if (rt.agent.mode === 'move' && rt.prevLegDir !== rt.agent.legDir) {
            spawnRipple(content, px, Math.round((rt.agent.y / 100) * height));
          }
        }
      }
      rt.prevLegDir = rt.agent.legDir;
      wrapper.classList.toggle('napping', rt.agent.mode === 'nap');
      wrapper.classList.toggle(
        'airborne',
        rt.agent.mode === 'hop-air' || profile === 'flyer' || profile === 'floater',
      );
    };

    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { width, height } = sizeRef.current;
      const t = now / 1000;

      residentsRt.forEach((rt, i) => {
        const view = residents[i];
        if (!view) return;
        const wrapper = wrappersRef.current[i];
        const img = spritesRef.current[i];
        if (!wrapper || !img) return;
        stepAgent(rt.agent, view.profile, SCENE_ZONES, dt, rng);
        animateAgent(
          rt,
          view.profile,
          view.speciesId,
          view.shiny,
          wrapper,
          img,
          legsRef.current[i] ?? null,
          shadowsRef.current[i] ?? null,
          dt,
          t,
          width,
          height,
        );
        const moodEl = moodsRef.current[i];
        if (moodEl) {
          const stats = residentStatsRef.current[i];
          if (stats) {
            const mood = moodOf(stats.hunger, stats.happiness, rt.agent.mode === 'nap');
            const icon = MOOD_ICON[mood];
            moodEl.textContent = icon;
            moodEl.classList.toggle('visible', icon !== '');
            moodEl.classList.toggle('feedable', mood === 'hungry');
          }
        }
      });

      if (
        residents.length > 0 &&
        now >= nextSpawnAtRef.current &&
        visitorsRef.current.length < VISITOR_MAX
      ) {
        spawnVisitor(now);
      }

      if (pityDueRef.current && !visitorsRef.current.some((v) => v.pity)) {
        if (visitorsRef.current.length >= VISITOR_MAX) {
          const oldest = visitorsRef.current.find((v) => !v.pity);
          if (oldest) {
            visitorsRef.current = visitorsRef.current.filter((v) => v.id !== oldest.id);
            visitorRuntimesRef.current.delete(oldest.id);
            setVisitors(visitorsRef.current);
          }
        }
        if (visitorsRef.current.length < VISITOR_MAX) spawnVisitor(now);
      }

      if (huntDuoRef.current.length > 0) {
        huntPityCarryRef.current += dt;
        if (huntPityCarryRef.current >= 60) {
          const minutes = Math.floor(huntPityCarryRef.current / 60);
          huntPityCarryRef.current -= minutes * 60;
          game.addHuntPityMinutes(minutes);
        }
      }

      const activeTrap = trapRef.current;
      if (!activeTrap && now >= nextTrapAtRef.current) {
        const spot = trapSpot(SCENE_ZONES, rng);
        const next: TrapView = {
          x: spot.x,
          y: spot.y,
          speciesId: pickTrapSpecies(rng),
          level: visitorLevel(rng),
          spawnAt: now,
        };
        trapRef.current = next;
        setTrap(next);
      } else if (activeTrap && now - activeTrap.spawnAt > TRAP_STAY_MS) {
        trapRef.current = null;
        setTrap(null);
        nextTrapAtRef.current = now + trapDelay(rng, false, trapPressureRef.current) * 1000;
      }

      for (const visitor of [...visitorsRef.current]) {
        const rt = visitorRuntimesRef.current.get(visitor.id);
        if (!rt) continue;
        const wrapper = visitorWrappersRef.current.get(visitor.id);
        const img = visitorSpritesRef.current.get(visitor.id);
        if (!wrapper || !img) continue;
        if (rt.leaving) {
          if (visitor.profile === 'walker') {
            if (stepVisitorExit(rt, dt)) {
              despawn(visitor.id);
              continue;
            }
          } else if (now >= rt.leaveAt) {
            despawn(visitor.id);
            continue;
          }
        } else if (now >= rt.leaveAt) {
          beginLeaving(rt);
        } else {
          stepAgent(rt.agent, visitor.profile, SCENE_ZONES, dt, rng);
        }
        animateAgent(
          rt,
          visitor.profile,
          visitor.speciesId,
          visitor.shiny,
          wrapper,
          img,
          visitorLegsRef.current.get(visitor.id) ?? null,
          visitorShadowsRef.current.get(visitor.id) ?? null,
          dt,
          t,
          width,
          height,
        );
        wrapper.classList.toggle('leaving', rt.leaving && visitor.profile !== 'walker');
      }
      const st = trainerStateRef.current;
      const dxT = st.tx - st.x;
      const dyT = st.ty - st.y;
      const distT = Math.hypot(dxT, dyT);
      st.moving = distT > 0.4;
      if (st.moving) {
        const speed = Math.min(distT, 9 * dt);
        st.x += (dxT / distT) * speed;
        st.y += (dyT / distT) * speed;
        if (Math.abs(dxT) > 0.15) st.facing = dxT > 0 ? 1 : -1;
      }
      const trainerEl = trainerRef.current;
      if (trainerEl) {
        const tpx = Math.round((st.x / 100) * width);
        const tpy = Math.round((st.y / 100) * height);
        trainerEl.style.transform = `translate(${tpx}px, ${tpy}px) scaleX(${st.facing})`;
        trainerEl.classList.toggle('moving', st.moving);
        const tagEl = trainerTagRef.current;
        if (tagEl) tagEl.style.transform = `scaleX(${st.facing})`;
      }

      const eng = engagementRef.current;
      if (
        watchRef.current &&
        !eng &&
        huntDuoRef.current.length > 0 &&
        now >= watchWanderAtRef.current
      ) {
        let bestId = -1;
        let bestDist = Infinity;
        for (const v of visitorsRef.current) {
          const rtv = visitorRuntimesRef.current.get(v.id);
          if (!rtv || rtv.leaving) continue;
          const d = Math.hypot(rtv.agent.x - st.x, rtv.agent.y - st.y);
          if (d < bestDist) {
            bestDist = d;
            bestId = v.id;
          }
        }
        if (bestId >= 0 && bestDist < 24) {
          const bestRt = visitorRuntimesRef.current.get(bestId);
          if (bestRt) {
            st.tx = bestRt.agent.x;
            st.ty = bestRt.agent.y;
            if (bestDist < 9 && !engagementRef.current) {
              const view = visitorsRef.current.find((v) => v.id === bestId);
              if (view) beginEngagement(view);
            }
          }
          watchWanderAtRef.current = now + 1200;
        } else {
          st.tx = SCENE_ZONES.minX + rng() * (SCENE_ZONES.maxX - SCENE_ZONES.minX);
          st.ty =
            SCENE_ZONES.groundMinY + rng() * (SCENE_ZONES.groundMaxY - SCENE_ZONES.groundMinY);
          watchWanderAtRef.current = now + 4000 + rng() * 3000;
        }
      }

      if (eng) {
        const rt = visitorRuntimesRef.current.get(eng.wildId);
        if (!rt || rt.leaving || huntDuoRef.current.length === 0) {
          engagementRef.current = null;
          setEngagement(null);
        } else if (eng.phase === 'chase') {
          st.tx = rt.agent.x;
          st.ty = rt.agent.y;
          if (Math.hypot(rt.agent.x - st.x, rt.agent.y - st.y) < 7) {
            eng.phase = 'fight';
            eng.nextAct = now + 700;
            setEngagement({
              wildId: eng.wildId,
              hp: eng.combatant.hp,
              maxHp: eng.combatant.maxHp,
              phase: 'fight',
            });
          }
        } else if (eng.phase === 'fight' && now >= eng.nextAct) {
          eng.nextAct = now + 900;
          const duoNow = huntDuoRef.current;
          const member = duoNow[eng.attackerIndex % duoNow.length];
          const slot = eng.attackerIndex % duoNow.length;
          eng.attackerIndex += 1;
          if (member) {
            const attacker = makeCombatant(
              member.speciesId,
              member.level,
              member.shiny,
              member.nickname,
            );
            const dmg = strikeDamage(attacker, eng.combatant, rng);
            eng.combatant.hp = Math.max(0, eng.combatant.hp - dmg);
            flashClass(followerRefs.current[slot] ?? null, 'lunge', 320);
            flashClass(visitorWrappersRef.current.get(eng.wildId) ?? null, 'hit-flash', 320);
            if (rng() < 0.4) {
              flashClass(
                followerRefs.current[Math.floor(rng() * duoNow.length)] ?? null,
                'recoil',
                320,
              );
            }
            if (eng.combatant.hp <= 0) {
              eng.phase = 'rest';
              eng.nextAct = now + 800;
              rt.agent.mode = 'idle';
              setEngagement({
                wildId: eng.wildId,
                hp: 0,
                maxHp: eng.combatant.maxHp,
                phase: 'rest',
              });
            } else {
              setEngagement({
                wildId: eng.wildId,
                hp: eng.combatant.hp,
                maxHp: eng.combatant.maxHp,
                phase: 'fight',
              });
            }
          }
        } else if (eng.phase === 'rest' && now >= eng.nextAct) {
          eng.phase = 'throw';
          eng.nextAct = now + 1700;
          throwHuntBall(st.x, st.y, rt.agent.x, rt.agent.y, width, height);
          flashClass(visitorWrappersRef.current.get(eng.wildId) ?? null, 'wobbling', 1000);
          setEngagement({ wildId: eng.wildId, hp: 0, maxHp: eng.combatant.maxHp, phase: 'throw' });
        } else if (eng.phase === 'throw' && now >= eng.nextAct) {
          const content = contentRef.current;
          const ballsBefore = game.getSnapshot().save.resources.pokeBalls;
          const caught =
            ballsBefore > 0 && game.useHuntBall() && rng() < wildCaptureChance(eng.combatant);
          if (caught) {
            burstHuntStars(rt.agent.x, rt.agent.y, width, height);
            if (content)
              spawnFloater(content, `Gotcha! ${speciesName(eng.combatant.speciesId)}!`, true);
            game.captureWild(eng.combatant.speciesId, eng.combatant.level, eng.combatant.shiny);
            despawn(eng.wildId);
          } else if (content) {
            spawnFloater(
              content,
              ballsBefore <= 0 ? 'No Poké Balls left!' : 'It broke free!',
              false,
            );
            beginLeaving(rt);
          }
          engagementRef.current = null;
          setEngagement(null);
        }
      }
      const duoNow = huntDuoRef.current;
      followerStateRef.current.forEach((f, i) => {
        const el = followerRefs.current[i];
        const member = duoNow[i];
        if (!member || !el) {
          if (el) el.style.display = 'none';
          return;
        }
        el.style.display = '';
        const targetX = st.x + (i === 0 ? -6.5 : 6.5);
        const targetY = st.y + 1.5;
        const ddx = targetX - f.x;
        const ddy = targetY - f.y;
        const dist = Math.hypot(ddx, ddy);
        let moved = 0;
        if (dist > 0.05) {
          moved = Math.min(dist, (dist > 12 ? 15 : 8.5) * dt);
          f.x += (ddx / dist) * moved;
          f.y += (ddy / dist) * moved;
          if (Math.abs(ddx) > 0.15) f.facing = ddx > 0 ? 1 : -1;
        }
        const fpx = Math.round((f.x / 100) * width);
        const fpy = Math.round((f.y / 100) * height);
        el.style.transform = `translate(${fpx}px, ${fpy}px) scaleX(${f.facing})`;
        el.classList.toggle('moving', moved > 0.04);
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      container.removeEventListener('wheel', onWheel);
      container.removeEventListener('click', onSceneClick);
    };
  }, [residentKey, residents.length]);

  if (residents.length === 0) {
    return (
      <div class={`scene ${isNight ? 'night' : 'day'}`}>
        <Pond />
        <p class="scene-empty">The sanctuary is quiet…</p>
      </div>
    );
  }

  const ballCount = Math.max(1, Math.min(8, Math.ceil(save.resources.pokeBalls / 5)));

  const gatherBalls = () => {
    const payout = game.clickBallPile();
    const content = contentRef.current;
    if (content) spawnFloater(content, `+${payout.gain}`, payout.lucky);
  };

  const petResident = (i: number) => {
    if (game.petResident(i) !== 'petted') return;
    const content = contentRef.current;
    const agent = agentsRef.current[i];
    if (!content || !agent) return;
    const { width, height } = sizeRef.current;
    spawnHearts(
      content,
      Math.round((agent.x / 100) * width),
      Math.round(((agent.y - 4) / 100) * height),
    );
  };

  const springTrap = () => {
    const current = trapRef.current;
    const content = contentRef.current;
    if (!current || !content) return;
    const { width, height } = sizeRef.current;
    const px = Math.round((current.x / 100) * width);
    const py = Math.round((current.y / 100) * height);
    for (let i = 0; i < 4; i++) {
      spawnDust(content, px, py, (i - 1.5) * 8);
    }
    spawnFloater(content, `It's ${speciesName(current.speciesId)}!`, true);
    if (game.startWildEncounter(current.speciesId, current.level, false)) {
      trapRef.current = null;
      setTrap(null);
      nextTrapAtRef.current =
        performance.now() + trapDelay(Math.random, false, trapPressureRef.current) * 1000;
    }
  };

  const feedResident = (i: number) => {
    if (!game.feedResident(i)) return;
    const content = contentRef.current;
    const agent = agentsRef.current[i];
    if (!content || !agent) return;
    const { width, height } = sizeRef.current;
    spawnFloater(content, 'Yum!', false);
    spawnHearts(
      content,
      Math.round((agent.x / 100) * width),
      Math.round(((agent.y - 4) / 100) * height),
    );
  };

  return (
    <div class={`scene ${isNight ? 'night' : 'day'}`} ref={containerRef} title="Scroll to zoom">
      <div class="scene-content" ref={contentRef}>
        <div class="sun-moon" aria-hidden="true" />
        <Pond />
        <SceneDecor />
        <button class="ball-pile" aria-label="Gather Poké Balls" onClick={gatherBalls}>
          {Array.from({ length: ballCount }, (_, i) => (
            <img
              class="ball"
              src={goItemUrl('pokeball_sprite')}
              alt=""
              key={i}
              aria-hidden="true"
              loading="lazy"
            />
          ))}
        </button>
        {trap && (
          <button
            class="trap-ball"
            aria-label="A mysterious Poke Ball"
            title="A Poke Ball lies on the ground..."
            style={{ left: `${trap.x}%`, top: `${trap.y}%` } as Record<string, string>}
            onClick={springTrap}
          >
            <img src={goItemUrl('pokeball_sprite')} alt="" aria-hidden="true" loading="lazy" />
          </button>
        )}
        {residents.map((resident, i) => (
          <div
            key={`${resident.speciesId}-${i}`}
            class={`resident profile-${resident.profile}`}
            title="Pet"
            onClick={() => petResident(i)}
            ref={(el) => {
              wrappersRef.current[i] = el;
            }}
          >
            <span
              class="mood-bubble"
              aria-hidden="true"
              title="Feed a berry"
              onClick={(e) => {
                e.stopPropagation();
                feedResident(i);
              }}
              ref={(el) => {
                moodsRef.current[i] = el;
              }}
            />
            <img
              ref={(el) => {
                spritesRef.current[i] = el;
              }}
              src={animatedSpriteUrl(resident.speciesId, resident.shiny, 'front')}
              alt={speciesName(resident.speciesId)}
              class={`${resident.profile === 'walker' ? 'body-layer ' : ''}${resident.shiny ? 'shiny' : ''}`}
            />
            {resident.profile === 'walker' && (
              <span
                class="foot-shadow"
                aria-hidden="true"
                ref={(el) => {
                  shadowsRef.current[i] = el;
                }}
              />
            )}
            {resident.profile === 'walker' && (
              <img
                ref={(el) => {
                  legsRef.current[i] = el;
                }}
                src={animatedSpriteUrl(resident.speciesId, resident.shiny, 'front')}
                alt=""
                aria-hidden="true"
                class={`leg-layer ${resident.shiny ? 'shiny' : ''}`}
              />
            )}
            <span class="level-badge">Lv {resident.level}</span>
          </div>
        ))}
        {visitors.map((visitor) => (
          <div
            key={`visitor-${visitor.id}`}
            class={`resident visitor profile-${visitor.profile}${visitor.pity ? ' pity' : ''}${
              engagement?.wildId === visitor.id &&
              (engagement.phase === 'rest' || engagement.phase === 'throw')
                ? ' resting'
                : ''
            }`}
            title="Wild Pokémon — click to engage"
            onClick={() => encounterVisitor(visitor)}
            ref={(el) => {
              if (el) visitorWrappersRef.current.set(visitor.id, el);
              else visitorWrappersRef.current.delete(visitor.id);
            }}
          >
            <img
              ref={(el) => {
                if (el) visitorSpritesRef.current.set(visitor.id, el);
                else visitorSpritesRef.current.delete(visitor.id);
              }}
              src={animatedSpriteUrl(visitor.speciesId, visitor.shiny, 'front')}
              alt={speciesName(visitor.speciesId)}
              class={`${visitor.profile === 'walker' ? 'body-layer ' : ''}${visitor.shiny ? 'shiny' : ''}`}
            />
            {visitor.profile === 'walker' && (
              <span
                class="foot-shadow"
                aria-hidden="true"
                ref={(el) => {
                  if (el) visitorShadowsRef.current.set(visitor.id, el);
                  else visitorShadowsRef.current.delete(visitor.id);
                }}
              />
            )}
            {visitor.profile === 'walker' && (
              <img
                ref={(el) => {
                  if (el) visitorLegsRef.current.set(visitor.id, el);
                  else visitorLegsRef.current.delete(visitor.id);
                }}
                src={animatedSpriteUrl(visitor.speciesId, visitor.shiny, 'front')}
                alt=""
                aria-hidden="true"
                class={`leg-layer ${visitor.shiny ? 'shiny' : ''}`}
              />
            )}
            <span class="level-badge">Lv {visitor.level}</span>
            {engagement?.wildId === visitor.id && (
              <div class={`hunt-hp ${engagement.phase}`}>
                <span
                  style={{ width: `${Math.max(0, (engagement.hp / engagement.maxHp) * 100)}%` }}
                />
              </div>
            )}
            {visitor.pity && (
              <span class="legendary-badge">{canonClassificationLabel(visitor.speciesId)}</span>
            )}
            <span
              class="type-badge"
              title={`${speciesName(visitor.speciesId)} · ${SPECIES_SEED[visitor.speciesId]?.types[0] ?? 'normal'}`}
              style={
                {
                  background: typeColor(SPECIES_SEED[visitor.speciesId]?.types[0] ?? 'normal'),
                } as Record<string, string>
              }
            >
              {goTypeIconUrl(SPECIES_SEED[visitor.speciesId]?.types[0] ?? 'normal') && (
                <img
                  src={goTypeIconUrl(SPECIES_SEED[visitor.speciesId]?.types[0] ?? 'normal') ?? ''}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                />
              )}
            </span>
            <span class="visitor-tag" aria-hidden="true">
              {visitor.pity ? canonClassificationLabel(visitor.speciesId).toLowerCase() : 'wild'}
            </span>
          </div>
        ))}
        <div class="trainer" ref={trainerRef} aria-hidden="true">
          <span class="trainer-shadow" />
          <span class="trainer-avatar">
            <span class="trainer-cap" />
            <span class="trainer-face" />
            <span class="trainer-body" />
          </span>
          <span class="trainer-tag" ref={trainerTagRef}>
            You
          </span>
        </div>
        {huntDuo.map((member, i) => (
          <div
            class={`hunt-follower profile-${locomotionOf(member.speciesId)}`}
            key={`hunt-${member.speciesId}-${i}`}
            ref={(el) => {
              followerRefs.current[i] = el;
            }}
          >
            <span class="foot-shadow" aria-hidden="true" />
            <img
              src={animatedSpriteUrl(member.speciesId, member.shiny, 'front')}
              onError={(e) => {
                const el = e.target as HTMLImageElement;
                const fallbackSrc = staticSpriteUrl(member.speciesId, member.shiny);
                if (el.src !== fallbackSrc) el.src = fallbackSrc;
              }}
              alt={speciesName(member.speciesId)}
              class={`${locomotionOf(member.speciesId) === 'walker' ? 'body-layer ' : ''}${member.shiny ? 'shiny' : ''}`}
            />
          </div>
        ))}
      </div>
      <HuntDock save={save} />
      <div class={`hunt-status${huntDuo.length > 0 ? ' active' : ''}`}>
        {huntDuo.length > 0 ? (
          <>
            <span class="hunt-status-dot" />
            Hunting · {habitatById(huntRoute(save))?.name ?? 'Sanctuary'} ·{' '}
            {huntDuo.map((member) => speciesName(member.speciesId)).join(' + ')}
            <button
              class={`hunt-watch${watchHunt ? ' on' : ''}`}
              onClick={() => setWatchHunt((w) => !w)}
            >
              {watchHunt ? '◉ Watching' : '▶ Watch hunt'}
            </button>
          </>
        ) : (
          <span>Arm a duo in the left dock to start hunting</span>
        )}
      </div>
      <span class="zoom-badge" ref={zoomBadgeRef} aria-hidden="true">
        ×1.0
      </span>
    </div>
  );
}

function spawnDust(
  container: HTMLElement,
  px: number,
  py: number,
  kick: number,
  soft = false,
): void {
  const dust = document.createElement('div');
  dust.className = soft ? 'dust soft' : 'dust';
  dust.style.left = `${px}px`;
  dust.style.top = `${py}px`;
  dust.style.setProperty('--kick', `${kick}px`);
  container.appendChild(dust);
  window.setTimeout(() => dust.remove(), 600);
}

function spawnRipple(container: HTMLElement, px: number, py: number): void {
  const ripple = document.createElement('div');
  ripple.className = 'ripple';
  ripple.style.left = `${px}px`;
  ripple.style.top = `${py}px`;
  container.appendChild(ripple);
  window.setTimeout(() => ripple.remove(), 900);
}

function spawnHearts(container: HTMLElement, px: number, py: number): void {
  for (let i = 0; i < 3; i++) {
    const heart = document.createElement('div');
    heart.className = 'heart-float';
    heart.textContent = '♥';
    heart.style.left = `${px + (i - 1) * 10}px`;
    heart.style.top = `${py}px`;
    heart.style.setProperty('--drift', `${(i - 1) * 8}px`);
    heart.style.animationDelay = `${i * 0.12}s`;
    container.appendChild(heart);
    window.setTimeout(() => heart.remove(), 1400);
  }
}

function spawnFloater(parent: HTMLElement, text: string, lucky: boolean): void {
  const floater = document.createElement('div');
  floater.className = lucky ? 'ball-float lucky' : 'ball-float';
  floater.textContent = lucky ? `Lucky find ${text}` : text;
  parent.appendChild(floater);
  window.setTimeout(() => floater.remove(), 800);
}

function Pond() {
  return <div class="pond" aria-hidden="true" />;
}

const DECOR_KINDS = ['tuft', 'flower', 'rock', 'bush'] as const;

function SceneDecor() {
  const rng = mulberry32(20261205);
  const items = Array.from({ length: 26 }, (_, i) => {
    const kind = DECOR_KINDS[Math.floor(rng() * DECOR_KINDS.length)] ?? 'tuft';
    const x = 4 + rng() * 92;
    const y = 32 + rng() * 62;
    const scale = 0.7 + rng() * 0.7;
    return { id: i, kind, x, y, scale };
  });
  return (
    <div class="scene-decor" aria-hidden="true">
      {items.map((item) => (
        <span
          key={item.id}
          class={`decor decor-${item.kind}`}
          style={{
            left: `${item.x}%`,
            top: `${item.y}%`,
            transform: `scale(${item.scale})`,
          }}
        />
      ))}
    </div>
  );
}
