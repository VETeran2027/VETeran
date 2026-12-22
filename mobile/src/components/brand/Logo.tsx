import { useRef } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient, Path, Stop } from "react-native-svg";
import { FUR } from "../../theme";

/** The pad with the veterinary cross cut out (evenodd), from the website's logo.svg. */
const PAD =
  "M32 29.5c-10 0-18.5 10.5-18.5 18 0 6.5 5.4 10 11 9 3.4-.6 5-2.4 7.5-2.4s4.1 1.8 7.5 2.4c5.6 1 11-2.5 11-9 0-7.5-8.5-18-18.5-18zM29.4 36.5h5.2v5.2h5.2v5.2h-5.2v5.2h-5.2v-5.2h-5.2v-5.2h5.2z";

/** Calico paw print with a vet cross. `dark` is the variant for espresso backgrounds. */
export function LogoMark({ size = 28, dark = false }: { size?: number; dark?: boolean }) {
  const toes = dark ? ["#E8A266", "#F0A060", "#E07B2E", "#C8894E"] : ["#C8894E", "#E07B2E", "#D2691E", "#6B4226"];
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {dark && (
        <Defs>
          <LinearGradient id="pad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#E8873B" />
            <Stop offset="1" stopColor="#C25E1E" />
          </LinearGradient>
        </Defs>
      )}
      <Ellipse cx="12.5" cy="29" rx="5.4" ry="7" rotation={-28} origin="12.5, 29" fill={toes[0]} />
      <Ellipse cx="23.5" cy="16.5" rx="6" ry="8" rotation={-10} origin="23.5, 16.5" fill={toes[1]} />
      <Ellipse cx="40.5" cy="16.5" rx="6" ry="8" rotation={10} origin="40.5, 16.5" fill={toes[2]} />
      <Ellipse cx="51.5" cy="29" rx="5.4" ry="7" rotation={28} origin="51.5, 29" fill={toes[3]} />
      <Path d={PAD} fill={dark ? "url(#pad)" : FUR.ink} fillRule="evenodd" />
    </Svg>
  );
}

/** "VET" in ginger, "eran" in espresso, as live text. */
export function Wordmark({ size = 20 }: { size?: number }) {
  return (
    <Text
      accessibilityRole="header"
      style={{ fontFamily: "Outfit_700Bold", fontSize: size, lineHeight: Math.round(size * 1.2), letterSpacing: -0.02 * size, color: FUR.espresso }}
    >
      <Text style={{ color: FUR.ginger }}>VET</Text>eran
    </Text>
  );
}

/** Logo + wordmark. The mark tilts -12° with a small spring when tapped. */
export function Brand({ size = 28 }: { size?: number }) {
  const tilt = useRef(new Animated.Value(0)).current;
  const wiggle = () => {
    tilt.setValue(0);
    Animated.sequence([
      Animated.timing(tilt, { toValue: 1, duration: 180, easing: Easing.out(Easing.back(2)), useNativeDriver: true }),
      Animated.timing(tilt, { toValue: 0, duration: 320, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }),
    ]).start();
  };
  const rotate = tilt.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-12deg"] });
  return (
    <View accessible accessibilityLabel="VETeran" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Pressable onPressIn={wiggle} hitSlop={6} accessible={false}>
        <Animated.View style={{ transform: [{ rotate }] }}>
          <LogoMark size={size} />
        </Animated.View>
      </Pressable>
      <Wordmark size={Math.round(size * 0.72)} />
    </View>
  );
}
