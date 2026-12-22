import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, View, type ViewStyle } from "react-native";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";

/**
 * Small animal faces that hide behind a card's top edge and peek over it, as
 * on the website. Decorative only: hidden from screen readers, not touchable,
 * and still (half-peeking) when the OS asks for reduced motion.
 *
 * Use sparingly, one per card at most, on a few key cards.
 */

export type Animal = "cat" | "dog" | "blackcat" | "bunny";

const W = 120;
const H = 90;

/** Eyes close to 10% height around their own centre line. */
function Eyes({ cy, closed, children }: { cy: number; closed: boolean; children: ReactNode }) {
  return <G transform={closed ? `translate(0 ${cy * 0.9}) scale(1 0.1)` : undefined}>{children}</G>;
}

function Face({ animal, blink }: { animal: Animal; blink: boolean }) {
  switch (animal) {
    case "cat":
      return (
        <>
          <Path d="M27 44 33 9 57 30Z" fill="#E07B2E" />
          <Path d="M93 44 87 9 63 30Z" fill="#E07B2E" />
          <Path d="M33 36 36 18 48 30Z" fill="#F4B79A" />
          <Path d="M87 36 84 18 72 30Z" fill="#F4B79A" />
          <Ellipse cx="60" cy="56" rx="37" ry="32" fill="#E07B2E" />
          <Path d="M60 25v10M52 26l2 8M68 26l-2 8" stroke="#A9501A" strokeWidth={3.2} strokeLinecap="round" />
          <Ellipse cx="60" cy="72" rx="17" ry="12" fill="#FBEBDD" />
          <Eyes cy={55} closed={blink}>
            <Ellipse cx="46" cy="55" rx="4.2" ry="5.4" fill="#1E1712" />
            <Ellipse cx="74" cy="55" rx="4.2" ry="5.4" fill="#1E1712" />
            <Circle cx="47.4" cy="53.2" r="1.4" fill="#fff" />
            <Circle cx="75.4" cy="53.2" r="1.4" fill="#fff" />
          </Eyes>
          <Path d="M56 65h8l-4 4.2z" fill="#D9746A" />
          <Path d="M60 69c0 3-3 4.5-5.5 3.2M60 69c0 3 3 4.5 5.5 3.2" stroke="#1E1712" strokeWidth={1.4} fill="none" strokeLinecap="round" />
          <Path d="M40 66 22 63M40 70 23 72M80 66 98 63M80 70 97 72" stroke="#1E1712" strokeOpacity={0.35} strokeWidth={1.1} strokeLinecap="round" />
          <Ellipse cx="38" cy="87" rx="13" ry="8" fill="#E8873B" />
          <Ellipse cx="82" cy="87" rx="13" ry="8" fill="#E8873B" />
          <Path d="M34 83v5M40 83v5M78 83v5M84 83v5" stroke="#A9501A" strokeWidth={1.4} strokeLinecap="round" />
        </>
      );
    case "dog":
      return (
        <>
          <Ellipse cx="60" cy="54" rx="33" ry="34" fill="#C8894E" />
          <Ellipse cx="29" cy="45" rx="11" ry="23" rotation={22} origin="29, 45" fill="#6B4226" />
          <Ellipse cx="91" cy="45" rx="11" ry="23" rotation={-22} origin="91, 45" fill="#6B4226" />
          <Ellipse cx="73" cy="50" rx="10" ry="11" fill="#6B4226" />
          <Ellipse cx="60" cy="70" rx="17" ry="13" fill="#F3E3CC" />
          <Eyes cy={51} closed={blink}>
            <Circle cx="47" cy="51" r="4.4" fill="#1E1712" />
            <Circle cx="73" cy="51" r="4.4" fill="#1E1712" />
            <Circle cx="48.3" cy="49.6" r="1.4" fill="#fff" />
            <Circle cx="74.3" cy="49.6" r="1.4" fill="#fff" />
          </Eyes>
          <Ellipse cx="60" cy="63" rx="6.5" ry="4.6" fill="#1E1712" />
          <Path d="M60 67v4M60 71c-2 3-6 3-7.5 1M60 71c2 3 6 3 7.5 1" stroke="#1E1712" strokeWidth={1.5} fill="none" strokeLinecap="round" />
          <Path d="M57 74.5h6v3.5a3 3 0 0 1-6 0z" fill="#E07A7A" />
          <Ellipse cx="38" cy="87" rx="13" ry="8" fill="#F3E3CC" />
          <Ellipse cx="82" cy="87" rx="13" ry="8" fill="#F3E3CC" />
          <Path d="M34 83v5M40 83v5M78 83v5M84 83v5" stroke="#C8894E" strokeWidth={1.4} strokeLinecap="round" />
        </>
      );
    case "blackcat":
      return (
        <>
          <Path d="M27 44 31 7 57 30Z" fill="#241A14" />
          <Path d="M93 44 89 7 63 30Z" fill="#241A14" />
          <Path d="M33 36 34 17 48 30Z" fill="#5A4034" />
          <Path d="M87 36 86 17 72 30Z" fill="#5A4034" />
          <Ellipse cx="60" cy="56" rx="37" ry="32" fill="#241A14" />
          <Eyes cy={55} closed={blink}>
            <Ellipse cx="46" cy="55" rx="6" ry="6.4" fill="#F2B33D" />
            <Ellipse cx="74" cy="55" rx="6" ry="6.4" fill="#F2B33D" />
            <Ellipse cx="46" cy="55" rx="1.6" ry="5" fill="#1E1712" />
            <Ellipse cx="74" cy="55" rx="1.6" ry="5" fill="#1E1712" />
          </Eyes>
          <Path d="M56 66h8l-4 4.2z" fill="#C9786E" />
          <Path d="M40 67 22 64M40 71 23 73M80 67 98 64M80 71 97 73" stroke="#FBF6EF" strokeOpacity={0.55} strokeWidth={1.1} strokeLinecap="round" />
          <Ellipse cx="38" cy="87" rx="13" ry="8" fill="#2E231C" />
          <Ellipse cx="82" cy="87" rx="13" ry="8" fill="#2E231C" />
        </>
      );
    case "bunny":
      return (
        <>
          <Ellipse cx="45" cy="24" rx="9" ry="24" rotation={-10} origin="45, 24" fill="#F7EDE1" stroke="#E2CDB5" strokeWidth={1.5} />
          <Ellipse cx="75" cy="24" rx="9" ry="24" rotation={10} origin="75, 24" fill="#F7EDE1" stroke="#E2CDB5" strokeWidth={1.5} />
          <Ellipse cx="45" cy="26" rx="4" ry="17" rotation={-10} origin="45, 26" fill="#F4C3AE" />
          <Ellipse cx="75" cy="26" rx="4" ry="17" rotation={10} origin="75, 26" fill="#F4C3AE" />
          <Ellipse cx="60" cy="60" rx="32" ry="29" fill="#F7EDE1" stroke="#E2CDB5" strokeWidth={1.5} />
          <Eyes cy={57} closed={blink}>
            <Circle cx="48" cy="57" r="4" fill="#1E1712" />
            <Circle cx="72" cy="57" r="4" fill="#1E1712" />
            <Circle cx="49.2" cy="55.7" r="1.3" fill="#fff" />
            <Circle cx="73.2" cy="55.7" r="1.3" fill="#fff" />
          </Eyes>
          <Path d="M57 66h6l-3 3.4z" fill="#D9746A" />
          <Path d="M60 69.4c0 2.6-2.6 3.8-4.6 2.8M60 69.4c0 2.6 2.6 3.8 4.6 2.8" stroke="#6B4226" strokeWidth={1.3} fill="none" strokeLinecap="round" />
          <Ellipse cx="44" cy="68" rx="5" ry="3" fill="#F4C3AE" opacity={0.6} />
          <Ellipse cx="76" cy="68" rx="5" ry="3" fill="#F4C3AE" opacity={0.6} />
          <Ellipse cx="40" cy="87" rx="12" ry="7.5" fill="#F7EDE1" stroke="#E2CDB5" strokeWidth={1.5} />
          <Ellipse cx="80" cy="87" rx="12" ry="7.5" fill="#F7EDE1" stroke="#E2CDB5" strokeWidth={1.5} />
        </>
      );
  }
}

const BLINK_OFFSET: Record<Animal, number> = { cat: 0, dog: 1400, blackcat: 2700, bunny: 4100 };
const SPRING = Easing.bezier(0.34, 1.56, 0.64, 1);

/**
 * An animal hiding behind the top edge of the card below it. Put it as the
 * first child of a card with `position: relative`, or use <PeekingCard>.
 * `popped` shows it fully (paws on the edge), otherwise ears and eyes only.
 */
export function PeekingAnimal({
  animal,
  popped = false,
  left = "70%",
  scale = 0.6,
}: {
  animal: Animal;
  popped?: boolean;
  /** Horizontal position of the animal's left edge. Keep it clear of the card's title. */
  left?: ViewStyle["left"];
  scale?: number;
}) {
  const w = W * scale;
  const h = H * scale;
  const y = useRef(new Animated.Value(h)).current; // fully hidden
  const [reduced, setReduced] = useState(false);
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => alive && setReduced(on)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const target = popped ? 0 : h * 0.3;
    if (reduced) {
      y.setValue(h * 0.3);
      return;
    }
    Animated.timing(y, { toValue: target, duration: popped ? 320 : 650, easing: SPRING, useNativeDriver: true }).start();
  }, [popped, reduced, h, y]);

  useEffect(() => {
    if (reduced) return;
    let close: ReturnType<typeof setTimeout> | undefined;
    const start = setTimeout(() => {
      const tick = () => {
        setBlink(true);
        close = setTimeout(() => setBlink(false), 140);
      };
      tick();
      interval = setInterval(tick, 5500);
    }, 1200 + BLINK_OFFSET[animal]);
    let interval: ReturnType<typeof setInterval> | undefined;
    return () => {
      clearTimeout(start);
      if (interval) clearInterval(interval);
      if (close) clearTimeout(close);
    };
  }, [animal, reduced]);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", bottom: "100%", left, width: w, height: h, overflow: "hidden", marginBottom: -1 }}
    >
      <Animated.View style={{ transform: [{ translateY: y }] }}>
        <Svg width={w} height={h} viewBox={`0 0 ${W} ${H}`}>
          <Face animal={animal} blink={blink} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/**
 * A wrapper that gives the card underneath room for an animal above its top
 * edge, and pops the animal up fully while the card is touched.
 */
export function PeekingCard({
  animal,
  left,
  children,
}: {
  animal: Animal;
  left?: ViewStyle["left"];
  children: ReactNode;
}) {
  const [touched, setTouched] = useState(false);
  return (
    <View
      style={{ marginTop: 40, position: "relative" }}
      onTouchStart={() => setTouched(true)}
      onTouchEnd={() => setTouched(false)}
      onTouchCancel={() => setTouched(false)}
    >
      {children}
      <PeekingAnimal animal={animal} left={left} popped={touched} />
    </View>
  );
}
