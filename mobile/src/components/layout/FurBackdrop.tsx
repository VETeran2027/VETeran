import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { FUR } from "../../theme";

/**
 * The screen background: cream with a few very large, very soft glows in
 * ginger, caramel and cocoa, fixed behind the content (as on the website).
 */
export default function FurBackdrop() {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: FUR.cream }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="g1" cx="12" cy="8" r="55" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#E07B2E" stopOpacity={0.16} />
            <Stop offset="1" stopColor="#E07B2E" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="g2" cx="95" cy="45" r="50" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#C8894E" stopOpacity={0.14} />
            <Stop offset="1" stopColor="#C8894E" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="g3" cx="20" cy="95" r="55" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#6B4226" stopOpacity={0.1} />
            <Stop offset="1" stopColor="#6B4226" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#g1)" />
        <Rect x="0" y="0" width="100" height="100" fill="url(#g2)" />
        <Rect x="0" y="0" width="100" height="100" fill="url(#g3)" />
      </Svg>
    </View>
  );
}
