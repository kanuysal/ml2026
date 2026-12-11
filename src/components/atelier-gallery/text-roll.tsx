import { animate, type Easing } from 'motion';
import {
  type ComponentRef,
  Fragment,
  type ReactNode,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { type RenderProp, useRender } from './ui-primitives';

const EASE: Easing = [0.84, 0, 0.22, 1];
const NON_BREAKING_SPACE = '\u00A0';

function Mask({ children, showMask }: { children: ReactNode; showMask: boolean }) {
  if (!showMask) return children;
  return <span className="overflow-clip">{children}</span>;
}

export function TextSplit({
  children,
  splitBy = 'letters',
  showMask = true,
  renderItems,
  render,
}: {
  children: string;
  splitBy?: 'letters' | 'words';
  showMask?: boolean;
  renderItems?: (char: string, index: number) => ReactNode;
  render?: RenderProp;
}) {
  const words = children.split(' ');
  let cursor = 0;

  const content = words.map((word, wordIndex) => {
    const isLast = wordIndex === words.length - 1;
    if (splitBy === 'words') {
      return (
        <Mask showMask={showMask} key={wordIndex}>
          {renderItems ? renderItems(word, wordIndex) : word}
          {!isLast && ' '}
        </Mask>
      );
    }

    const letters = Array.from(word).map((char) => {
      const index = cursor++;
      return (
        <Mask showMask={showMask} key={index}>
          {renderItems ? renderItems(char, index) : char}
        </Mask>
      );
    });

    let spacer: ReactNode = null;
    if (!isLast) {
      const index = cursor++;
      spacer = (
        <Mask showMask={showMask} key={index}>
          {renderItems ? renderItems(' ', index) : NON_BREAKING_SPACE}
        </Mask>
      );
    }

    return (
      <Fragment key={wordIndex}>
        <span className="inline-block">
          {letters}
          {spacer}
        </span>
        {!isLast && <wbr />}
      </Fragment>
    );
  });

  return useRender({ render, defaultElement: <span />, props: { children: content } });
}

type DisplaceLetterHandle = { play: (delay?: number) => void };

function getDir(dir: 'forward' | 'backward' | 'random'): 1 | -1 {
  if (dir === 'random') return Math.random() > 0.5 ? 1 : -1;
  return dir === 'forward' ? 1 : -1;
}

function DisplaceLetter({
  ref,
  char,
  enableHover,
  axis,
  direction,
  duration,
  cycles,
  onComplete,
}: {
  ref: React.Ref<DisplaceLetterHandle>;
  char: string;
  enableHover: boolean;
  axis: 'x' | 'y';
  direction: 'forward' | 'backward' | 'random';
  duration: number;
  cycles: number;
  onComplete?: () => void;
}) {
  const isPlayingRef = useRef(false);
  const clonedCharsRef = useRef<(ComponentRef<'span'> | null)[]>([]);
  const currentCharRef = useRef<ComponentRef<'span'> | null>(null);

  const startPlay = useCallback(
    async (delay = 0) => {
      if (isPlayingRef.current) return;
      isPlayingRef.current = true;
      const dir = getDir(direction);

      clonedCharsRef.current.forEach((clone, i) => {
        if (!clone) return;
        if (axis === 'y') {
          clone.style.top = `${(i + 1) * dir * -100}%`;
          clone.style.left = '0';
        } else {
          clone.style.left = `${(i + 1) * dir * -100}%`;
          clone.style.top = '0';
        }
      });

      await animate(
        [currentCharRef.current, ...clonedCharsRef.current.filter((span) => span !== null)],
        axis === 'y'
          ? { y: [`${dir * cycles * 100}%`, '0%'] }
          : { x: [`${dir * cycles * 100}%`, '0%'] },
        { duration, delay, ease: EASE }
      );
      isPlayingRef.current = false;
      onComplete?.();
    },
    [axis, direction, duration, cycles, onComplete]
  );

  useImperativeHandle(ref, () => ({ play: startPlay }), [startPlay]);

  return (
    <span
      onMouseEnter={enableHover ? () => void startPlay() : undefined}
      className={`${axis === 'y' ? 'overflow-y-clip' : 'overflow-x-clip'} inline-block relative whitespace-pre`}
    >
      {Array.from({ length: cycles }, (_, i) => (
        <span
          key={i}
          ref={(clone) => {
            clonedCharsRef.current[i] = clone;
          }}
          aria-hidden={true}
          className="absolute"
          style={
            axis === 'y' ? { top: `${(i + 1) * -100}%`, left: 0 } : { left: `${(i + 1) * -100}%`, top: 0 }
          }
        >
          {char}
        </span>
      ))}
      <span ref={currentCharRef} className="block">
        {char}
      </span>
    </span>
  );
}

export function TextRoll({
  children,
  axis = 'y',
  mode = 'letters',
  direction = 'random',
  playOnMount = true,
  playOnHover = true,
  stagger = 0,
  duration = 0.8,
  cycles = 2,
  render,
}: {
  children: string;
  axis?: 'x' | 'y';
  mode?: 'letters' | 'group';
  direction?: 'forward' | 'backward' | 'random';
  playOnMount?: boolean;
  playOnHover?: boolean;
  stagger?: number;
  duration?: number;
  cycles?: number;
  render?: RenderProp;
}) {
  const letterRefs = useRef<(DisplaceLetterHandle | null)[]>([]);
  const isPlayingRef = useRef(false);
  const completedRef = useRef(0);

  const handleLetterComplete = useCallback(() => {
    if (!isPlayingRef.current) return;
    completedRef.current++;
    if (completedRef.current >= letterRefs.current.length) {
      isPlayingRef.current = false;
      completedRef.current = 0;
    }
  }, []);

  const triggerPlay = useCallback(() => {
    if (isPlayingRef.current) return;
    isPlayingRef.current = true;
    completedRef.current = 0;
    letterRefs.current.forEach((letter, index) => {
      letter?.play(stagger * index);
    });
  }, [stagger]);

  useEffect(() => {
    if (playOnMount) triggerPlay();
  }, [playOnMount, triggerPlay]);

  return useRender({
    render,
    defaultElement: <span />,
    props: {
      onMouseEnter: playOnHover && mode === 'group' ? triggerPlay : undefined,
      children: (
        <TextSplit
          showMask={false}
          splitBy="letters"
          renderItems={(char, index) => (
            <DisplaceLetter
              ref={(letter) => {
                letterRefs.current[index] = letter;
              }}
              char={char}
              enableHover={playOnHover && mode === 'letters'}
              direction={direction}
              axis={axis}
              duration={duration}
              cycles={cycles}
              onComplete={handleLetterComplete}
            />
          )}
        >
          {children}
        </TextSplit>
      ),
    },
  });
}
