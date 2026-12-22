/**
 * HTML elements, rebuilt from React Native primitives.
 *
 * The screens of this app were first written for the browser. Each tag they
 * used (`div`, `p`, `button`, `input`, `select`, ...) has a counterpart here
 * with the same props, so the screens keep their structure, their Tailwind
 * classes and their event handlers (`onClick`, `onChange(e => e.target.value)`,
 * `onSubmit`). What a browser did for free and React Native does not is done
 * here once: text styles cascade to descendants, bare strings are wrapped in
 * <Text>, `flex` means a row, grids lay out in columns, forms submit and check
 * `required`, file inputs open the photo library or document picker, and date
 * inputs open the native picker.
 */
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import * as DocumentPicker from "expo-document-picker";
import { Image as ExpoImage } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, {
  Children,
  createContext,
  forwardRef,
  Fragment,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactElement, ReactNode } from "react";
import {
  Alert,
  Linking,
  Modal as RNModal,
  Platform,
  Pressable,
  ScrollView,
  Text as RNText,
  TextInput,
  View,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import SvgBase, {
  Circle as SvgCircle,
  Ellipse as SvgEllipse,
  G as SvgG,
  Line as SvgLine,
  Path as SvgPath,
  Polygon as SvgPolygon,
  Polyline as SvgPolyline,
  Rect as SvgRect,
} from "react-native-svg";
import { API_HEADERS, API_ORIGIN, apiUrl, deviceFile, type DeviceFile } from "./platform";
import { finishText, resolveClasses, TEXT_KEYS, withFont, type Resolved } from "./tw";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ViewNode = React.ComponentRef<typeof View>;
type ScrollNode = React.ComponentRef<typeof ScrollView>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyProps = Record<string, any> & { children?: ReactNode; className?: string };

/* eslint-disable @typescript-eslint/no-explicit-any */
/** What the screens may pass to an element: HTML-style props and handlers. */
export interface DomProps {
  [key: string]: any;
  className?: string;
  children?: ReactNode;
  style?: any;
  ref?: any;
  onClick?: (event: any) => void;
  onChange?: (event: any) => void;
  onSubmit?: (event: any) => void;
  onKeyDown?: (event: any) => void;
  onBlur?: (event: any) => void;
  onFocus?: (event: any) => void;
  onToggle?: (event: any) => void;
  onError?: (event: any) => void;
  onLoad?: (event: any) => void;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
export type DomComponent = (props: DomProps) => ReactElement | null;

// ---------------------------------------------------------------------------
// Scrolling and element handles
//
// The web code scrolls elements into view (`el.scrollIntoView()`), looks them
// up by id and focuses them. A phone scrolls inside ScrollViews, so each
// scroll container registers itself and each element ref exposes a small
// DOM-like handle that knows how to scroll its nearest container to it.

interface ScrollHost {
  ref: React.RefObject<ScrollNode | null>;
  offset: { current: number };
}

const ScrollHostContext = createContext<ScrollHost | null>(null);
let pageScrollHost: ScrollHost | null = null;

/** Register the screen's main ScrollView (AppLayout does this). */
export function usePageScrollHost(): ScrollHost & { onScroll: (e: { nativeEvent: { contentOffset: { y: number } } }) => void } {
  const ref = useRef<ScrollNode | null>(null);
  const offset = useRef(0);
  const host = useMemo(() => ({ ref, offset }), []);
  useEffect(() => {
    pageScrollHost = host;
    return () => {
      if (pageScrollHost === host) pageScrollHost = null;
    };
  }, [host]);
  return { ...host, onScroll: (e) => (offset.current = e.nativeEvent.contentOffset.y) };
}

export const PageScrollProvider = ScrollHostContext.Provider;

/** `window.scrollTo({ top })` for the current screen. */
export function scrollPageTo(top = 0, animated = true): void {
  pageScrollHost?.ref.current?.scrollTo({ y: top, animated });
}

export interface ElementHandle {
  scrollIntoView: (options?: { block?: "start" | "center" | "nearest" | "end"; behavior?: string }) => void;
  focus: (_options?: unknown) => void;
  blur: () => void;
  contains: (_other: unknown) => boolean;
  /** The web code searched inside an element for a control to focus; nothing to find natively. */
  querySelector: <T = unknown>(_selector: string) => T | null;
  getBoundingClientRect: () => { top: number; left: number; width: number; height: number; bottom: number; right: number };
  measure: () => Promise<{ x: number; y: number; width: number; height: number }>;
}

const elementsById = new Map<string, ElementHandle>();

/** `document.getElementById` for elements rendered with an `id`. */
export function getElementById(id: string): ElementHandle | null {
  return elementsById.get(id) ?? null;
}

function measureInWindow(node: ViewNode | null): Promise<{ x: number; y: number; width: number; height: number }> {
  return new Promise((resolve) => {
    if (!node || typeof (node as unknown as { measureInWindow?: unknown }).measureInWindow !== "function") {
      resolve({ x: 0, y: 0, width: 0, height: 0 });
      return;
    }
    node.measureInWindow((x: number, y: number, width: number, height: number) => resolve({ x, y, width, height }));
  });
}

function useElementHandle(ref: React.Ref<unknown>, id: string | undefined) {
  const nodeRef = useRef<ViewNode | null>(null);
  const host = useContext(ScrollHostContext);
  const lastRect = useRef({ top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 });
  const handle = useMemo<ElementHandle>(
    () => ({
      scrollIntoView(options) {
        const target = host ?? pageScrollHost;
        const scroller = target?.ref.current as unknown as ViewNode | null;
        if (!target || !scroller) return;
        Promise.all([measureInWindow(nodeRef.current), measureInWindow(scroller)]).then(([el, box]) => {
          const block = options?.block ?? "start";
          const relTop = el.y - box.y;
          if (block === "nearest" && relTop >= 0 && relTop + el.height <= box.height) return;
          let y = target.offset.current + relTop - 12;
          if (block === "center") y = target.offset.current + relTop - (box.height - el.height) / 2;
          if (block === "end" || (block === "nearest" && relTop + el.height > box.height)) {
            y = target.offset.current + relTop + el.height - box.height + 12;
          }
          target.ref.current?.scrollTo({ y: Math.max(0, y), animated: true });
        });
      },
      focus() {},
      blur() {},
      contains: () => false,
      querySelector: () => null,
      getBoundingClientRect: () => lastRect.current,
      measure: () => measureInWindow(nodeRef.current),
    }),
    [host],
  );
  useImperativeHandle(ref, () => handle, [handle]);
  useEffect(() => {
    if (!id) return;
    elementsById.set(id, handle);
    return () => {
      if (elementsById.get(id) === handle) elementsById.delete(id);
    };
  }, [id, handle]);
  const onLayout = useCallback(() => {
    measureInWindow(nodeRef.current).then(({ x, y, width, height }) => {
      lastRect.current = { top: y, left: x, width, height, bottom: y + height, right: x + width };
    });
  }, []);
  return { nodeRef, onLayout };
}

// ---------------------------------------------------------------------------
// Contexts

interface TextCascade {
  style: TextStyle;
  leading?: number;
  tracking?: number;
}

const BASE_TEXT: TextCascade = { style: { color: "#241A14", fontSize: 16, lineHeight: 24 } };
const TextContext = createContext<TextCascade>(BASE_TEXT);
const InTextContext = createContext(false);
/**
 * Whether the parent lays children out in a row. CSS flex items shrink by
 * default (flex-shrink: 1) and React Native's do not, so a long paragraph
 * beside a button would run off the screen instead of wrapping.
 */
const RowContext = createContext(false);

interface FormApi {
  submit: () => void;
  register: (id: string, check: () => string | null) => () => void;
}
const FormContext = createContext<FormApi | null>(null);

const LabelContext = createContext<{ setToggle: (fn: (() => void) | null) => void } | null>(null);
const ListContext = createContext<{ marker: "disc" | "decimal" | null } | null>(null);
const DetailsContext = createContext<{ open: boolean; toggle: () => void } | null>(null);

// ---------------------------------------------------------------------------
// Events: enough of the DOM event shape for the handlers the screens contain.

export interface ShimEvent {
  target: AnyProps;
  currentTarget: AnyProps;
  key?: string;
  preventDefault: () => void;
  stopPropagation: () => void;
  nativeEvent?: unknown;
}

function makeEvent(target: AnyProps = {}, extra: Partial<ShimEvent> = {}): ShimEvent {
  return {
    target,
    currentTarget: target,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
    ...extra,
  };
}

// ---------------------------------------------------------------------------
// Style helpers

function cascade(parent: TextCascade, own: Resolved, extra?: TextStyle): TextCascade {
  const style = { ...parent.style, ...own.text, ...(extra ?? {}) };
  // A font size set here without a line height should not keep the parent's.
  if (own.text.fontSize !== undefined && own.text.lineHeight === undefined && own.leading === undefined) {
    style.lineHeight = Math.round((own.text.fontSize as number) * 1.45);
  }
  return {
    style,
    leading: own.leading ?? (own.text.fontSize !== undefined ? undefined : parent.leading),
    tracking: own.tracking ?? parent.tracking,
  };
}

function textStyleOf(c: TextCascade): TextStyle {
  return finishText(withFont(c.style, true), c.leading, c.tracking);
}

function viewOnly(style: ViewStyle | TextStyle): ViewStyle {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(style)) if (!TEXT_KEYS.has(k)) out[k] = v;
  return out as ViewStyle;
}

function inlineStyle(style: unknown): Record<string, unknown> {
  if (!style || typeof style !== "object") return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(style as Record<string, unknown>)) {
    if (v === undefined || v === null) continue;
    if (typeof v === "string" && /^-?\d+(\.\d+)?px$/.test(v)) out[k] = parseFloat(v);
    else if (k === "backgroundImage" || k === "transition" || k === "cursor" || k === "gridTemplateColumns") continue;
    else if (k === "transform" && typeof v === "string") continue;
    else if (k === "objectPosition") continue;
    else out[k] = v;
  }
  return out;
}

function a11y(props: AnyProps): AnyProps {
  const out: AnyProps = {};
  if (props["aria-label"]) out.accessibilityLabel = String(props["aria-label"]);
  if (props.title && typeof props.title === "string") out.accessibilityHint = props.title;
  if (props.testID) out.testID = props.testID;
  if (props["data-testid"]) out.testID = props["data-testid"];
  if (props.id) out.nativeID = String(props.id);
  return out;
}

// ---------------------------------------------------------------------------
// Flow layout: inline children become one <Text>, block children stay views.

type ElementType = { __inline?: boolean; __box?: (props: AnyProps) => boolean };

function flatten(children: ReactNode): ReactNode[] {
  const out: ReactNode[] = [];
  Children.forEach(children, (child) => {
    if (child === null || child === undefined || typeof child === "boolean") return;
    if (isValidElement(child) && child.type === Fragment) {
      out.push(...flatten((child.props as AnyProps).children));
      return;
    }
    out.push(child);
  });
  return out;
}

/** `block` (not `inline-block`): a span that CSS puts on a line of its own. */
const BLOCK_CLASS = /(^|\s)block(\s|$)/;

function isBlockSpan(child: ReactNode): boolean {
  if (!isValidElement(child)) return false;
  const type = child.type as unknown as ElementType;
  const className = (child.props as AnyProps).className;
  return !!type && typeof type !== "string" && !!type.__inline && typeof className === "string" && BLOCK_CLASS.test(className);
}

function isInline(child: ReactNode): boolean {
  if (typeof child === "string" || typeof child === "number") return true;
  if (isBlockSpan(child)) return false;
  if (isValidElement(child)) {
    const type = child.type as unknown as ElementType;
    return !!type && typeof type !== "string" && !!type.__inline;
  }
  return false;
}

function isBlank(child: ReactNode): boolean {
  return typeof child === "string" && child.trim() === "";
}

interface FlowOptions {
  cascade: TextCascade;
  lines?: number;
  /** Children of a flex container are separate items (CSS blockification). */
  flexItems?: boolean;
}

function TextRun({ items, cascade: c, lines }: { items: ReactNode[]; cascade: TextCascade; lines?: number }) {
  const inRow = useContext(RowContext);
  return (
    <InTextContext.Provider value={true}>
      <RNText style={inRow ? [{ flexShrink: 1 }, textStyleOf(c)] : textStyleOf(c)} numberOfLines={lines}>
        {items}
      </RNText>
    </InTextContext.Provider>
  );
}

function flow(children: ReactNode, { cascade: c, lines, flexItems }: FlowOptions): ReactNode[] {
  const items = flatten(children);
  if (items.length === 0) return [];
  if (flexItems && items.length > 1) {
    // Adjacent bare strings form one anonymous item; every element is its own.
    const out: ReactNode[] = [];
    let strings: ReactNode[] = [];
    const flushStrings = () => {
      if (strings.length && !strings.every(isBlank)) {
        out.push(<TextRun key={`s${out.length}`} items={strings} cascade={c} lines={lines} />);
      }
      strings = [];
    };
    for (const item of items) {
      if (typeof item === "string" || typeof item === "number") strings.push(item);
      else {
        flushStrings();
        out.push(isInline(item) ? <TextRun key={`i${out.length}`} items={[item]} cascade={c} lines={lines} /> : item);
      }
    }
    flushStrings();
    return out;
  }
  if (items.every(isInline)) {
    if (items.every(isBlank)) return [];
    return [<TextRun key="t" items={items} cascade={c} lines={lines} />];
  }
  const out: ReactNode[] = [];
  let run: ReactNode[] = [];
  const flush = () => {
    if (run.length && !run.every(isBlank)) {
      out.push(<TextRun key={`t${out.length}`} items={run} cascade={c} lines={lines} />);
    }
    run = [];
  };
  for (const item of items) {
    if (isInline(item)) run.push(item);
    else {
      flush();
      out.push(item);
    }
  }
  flush();
  return out;
}

function childSpan(child: ReactNode): number {
  if (isValidElement(child)) {
    const cls = (child.props as AnyProps).className;
    if (typeof cls === "string") {
      const m = cls.match(/(?:^|\s)col-span-(\d+|full)(?:\s|$)/);
      if (m) return m[1] === "full" ? 99 : Number(m[1]);
    }
  }
  return 1;
}

function layoutChildren(items: ReactNode[], r: Resolved): ReactNode {
  if (r.grid && r.grid.cols > 1) {
    const { cols, colGap } = r.grid;
    return items.map((child, i) => {
      const span = Math.min(childSpan(child), cols);
      return (
        <View key={i} style={{ width: `${(100 * span) / cols}%`, paddingHorizontal: colGap / 2 }}>
          {child}
        </View>
      );
    });
  }
  if (r.divideY && !r.row) {
    return items.map((child, i) =>
      i === 0 ? (
        child
      ) : (
        <View key={i} style={{ borderTopWidth: 1, borderColor: r.divideY }}>
          {child}
        </View>
      ),
    );
  }
  if (r.divideX && r.row) {
    return items.map((child, i) =>
      i === 0 ? (
        child
      ) : (
        <View key={i} style={{ borderLeftWidth: 1, borderColor: r.divideX }}>
          {child}
        </View>
      ),
    );
  }
  return items;
}

function containerStyle(r: Resolved): ViewStyle {
  const style = viewOnly(r.view);
  if (r.grid) {
    if (r.grid.cols > 1) {
      return {
        ...style,
        flexDirection: "row",
        flexWrap: "wrap",
        marginHorizontal: ((style.marginHorizontal as number) ?? 0) - r.grid.colGap / 2,
        rowGap: r.grid.rowGap,
      };
    }
    return { ...style, rowGap: r.grid.rowGap };
  }
  return style;
}

// ---------------------------------------------------------------------------
// Block elements

interface BlockOptions {
  defaults?: string;
  text?: TextStyle;
  pressable?: boolean;
}

function useBlock(props: AnyProps, opts: BlockOptions = {}) {
  const parent = useContext(TextContext);
  const r = resolveClasses(`${opts.defaults ?? ""} ${props.className ?? ""}`, { disabled: !!props.disabled });
  const c = cascade(parent, r, opts.text);
  return { r, c };
}

const Block = forwardRef<unknown, AnyProps & { __opts?: BlockOptions }>(function Block(props, ref) {
  const { __opts, children, style, onClick, hidden } = props;
  const { r, c } = useBlock(props, __opts);
  const { nodeRef, onLayout } = useElementHandle(ref, props.id);
  const scrollRef = useRef<ScrollNode | null>(null);
  const scrollOffset = useRef(0);
  const innerHost = useMemo(() => ({ ref: scrollRef, offset: scrollOffset }), []);
  if (hidden) return null;
  const items = flow(children, { cascade: c, lines: r.lines, flexItems: r.flex || !!r.grid });
  const content = layoutChildren(items, r);
  const inRow = useContext(RowContext);
  const base = { ...(inRow ? { flexShrink: 1 } : null), ...containerStyle(r), ...inlineStyle(style) } as ViewStyle;
  const pointerEvents = r.pointerNone ? "box-none" : undefined;
  let body: ReactNode;
  if (r.scrollY || r.scrollX) {
    const { padding, paddingHorizontal, paddingVertical, paddingTop, paddingBottom, paddingLeft, paddingRight, rowGap, columnGap, gap, flexDirection, alignItems, justifyContent, flexWrap, ...outer } = base;
    body = (
      <ScrollView
        ref={(node) => {
          scrollRef.current = node;
          nodeRef.current = node as unknown as ViewNode;
        }}
        onScroll={(e) => (scrollOffset.current = e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={32}
        onLayout={onLayout}
        horizontal={r.scrollX && !r.scrollY}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        style={outer}
        contentContainerStyle={{ padding, paddingHorizontal, paddingVertical, paddingTop, paddingBottom, paddingLeft, paddingRight, rowGap, columnGap, gap, flexDirection, alignItems, justifyContent, flexWrap } as ViewStyle}
        {...a11y(props)}
      >
        <ScrollHostContext.Provider value={innerHost}>{content}</ScrollHostContext.Provider>
      </ScrollView>
    );
  } else if (onClick) {
    body = (
      <Pressable
        ref={nodeRef}
        onLayout={onLayout}
        style={base}
        onPress={(e) => onClick(makeEvent(props, { nativeEvent: e }))}
        pointerEvents={pointerEvents}
        {...a11y(props)}
      >
        {content}
      </Pressable>
    );
  } else {
    body = (
      <View ref={nodeRef} onLayout={onLayout} style={base} pointerEvents={pointerEvents} {...a11y(props)}>
        {content}
      </View>
    );
  }
  return (
    <RowContext.Provider value={r.row && !r.scrollX}>
      <TextContext.Provider value={c}>{body}</TextContext.Provider>
    </RowContext.Provider>
  );
});

function block(name: string, opts?: BlockOptions): DomComponent {
  const C = forwardRef<unknown, AnyProps>(function C(props, ref) {
    return <Block ref={ref} {...props} __opts={opts} />;
  });
  C.displayName = name;
  return C as unknown as DomComponent;
}

export const Div = block("Div");
export const Section = block("Section");
export const Header = block("Header");
export const Footer = block("Footer");
export const Main = block("Main");
export const Nav = block("Nav");
export const Aside = block("Aside");
export const Article = block("Article");
export const Figure = block("Figure");
export const Fieldset = block("Fieldset");
export const Dl = block("Dl");
export const Dd = block("Dd");
export const Table = block("Table");
export const Thead = block("Thead");
export const Tbody = block("Tbody");
export const Tr = block("Tr", { defaults: "flex" });
export const Td = block("Td", { defaults: "flex-1" });
export const Th = block("Th", { defaults: "flex-1 font-semibold" });
export const P = block("P");
export const Dt = block("Dt");
export const Legend = block("Legend");
export const Figcaption = block("Figcaption");
export const Blockquote = block("Blockquote");
export const Pre = block("Pre", { text: { fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" } });
// Tailwind's preflight resets heading sizes, so headings only differ by their classes.
export const H1 = block("H1");
export const H2 = block("H2");
export const H3 = block("H3");
export const H4 = block("H4");
export const H5 = block("H5");
export const H6 = block("H6");

export const Ul = forwardRef<unknown, AnyProps>(function Ul(props, ref) {
  const marker = /\blist-disc\b/.test(props.className ?? "") ? "disc" : null;
  return (
    <ListContext.Provider value={{ marker }}>
      <Block ref={ref} {...props} />
    </ListContext.Provider>
  );
}) as unknown as DomComponent;

export const Ol = forwardRef<unknown, AnyProps>(function Ol(props, ref) {
  const marker = /\blist-decimal\b/.test(props.className ?? "") ? "decimal" : null;
  return (
    <ListContext.Provider value={{ marker }}>
      <Block ref={ref} {...props} />
    </ListContext.Provider>
  );
}) as unknown as DomComponent;

export function Li(props: DomProps) {
  const list = useContext(ListContext);
  if (list?.marker) {
    const items = flatten(props.children);
    const allInline = items.every(isInline);
    return (
      <Block {...props} className={`flex items-start ${props.className ?? ""}`}>
        <Span className="pr-2">{list.marker === "disc" ? "\u2022" : "\u2013"}</Span>
        {allInline ? <Span className="flex-1">{props.children}</Span> : <Div className="flex-1">{props.children}</Div>}
      </Block>
    );
  }
  return <Block {...props} />;
}

export const Form = forwardRef<unknown, AnyProps>(function Form({ onSubmit, children, ...rest }, ref) {
  const checks = useRef(new Map<string, () => string | null>());
  const api = useMemo<FormApi>(
    () => ({
      register(id, check) {
        checks.current.set(id, check);
        return () => checks.current.delete(id);
      },
      submit() {
        for (const check of checks.current.values()) {
          const problem = check();
          if (problem) {
            Alert.alert("Check this form", problem);
            return;
          }
        }
        onSubmit?.(makeEvent(rest));
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onSubmit],
  );
  return (
    <FormContext.Provider value={api}>
      <Block ref={ref} {...rest}>
        {children}
      </Block>
    </FormContext.Provider>
  );
}) as unknown as DomComponent;

export function Label(props: DomProps) {
  const toggleRef = useRef<(() => void) | null>(null);
  const ctx = useMemo(() => ({ setToggle: (fn: (() => void) | null) => (toggleRef.current = fn) }), []);
  return (
    <LabelContext.Provider value={ctx}>
      <Block
        {...props}
        onClick={
          props.onClick ??
          (() => {
            toggleRef.current?.();
          })
        }
      />
    </LabelContext.Provider>
  );
}

export function Details({ open: initial, onToggle, children, ...rest }: DomProps) {
  const [open, setOpen] = useState(!!initial);
  const ctx = useMemo(
    () => ({
      open,
      toggle: () => {
        setOpen((o) => !o);
        onToggle?.(makeEvent({ open: !open }));
      },
    }),
    [open, onToggle],
  );
  const items = flatten(children);
  return (
    <DetailsContext.Provider value={ctx}>
      <Block {...rest}>
        {items.filter((item) => open || (isValidElement(item) && item.type === Summary))}
      </Block>
    </DetailsContext.Provider>
  );
}

export function Summary(props: DomProps) {
  const details = useContext(DetailsContext);
  return <Block {...props} onClick={() => details?.toggle()} />;
}

export function Hr({ className, style }: DomProps) {
  const r = resolveClasses(`border-t border-slate-200 ${className ?? ""}`);
  return <View style={{ ...viewOnly(r.view), ...inlineStyle(style) }} />;
}

// ---------------------------------------------------------------------------
// Inline elements

const BOX = /(^|\s)(p[xytrbl]?-|rounded|ring|border|h-|w-|size-|min-w|max-w|inline-flex|flex|inline-block|block|gap-|shadow|grid)/;

function inline(name: string, defaults?: string, extraText?: TextStyle) {
  const C = (props: AnyProps) => {
    const inText = useContext(InTextContext);
    const parent = useContext(TextContext);
    const inRow = useContext(RowContext);
    const className = `${defaults ?? ""} ${props.className ?? ""}`;
    if (props.hidden) return null;
    // A span with padding, a border or a size is a box (a pill, a badge).
    // So is a span holding `block` spans: each of those takes its own line
    // (otherwise "Cat" and "View basic care" run together as "CatView").
    if (BOX.test(props.className ?? "") || flatten(props.children).some(isBlockSpan)) {
      const content = <Block {...props} className={className} __opts={{ text: extraText }} />;
      return inText ? <InTextContext.Provider value={false}>{content}</InTextContext.Provider> : content;
    }
    const r = resolveClasses(className);
    if (r.hidden) return null;
    const own = { ...r.view, ...(extraText ?? {}), ...inlineStyle(props.style) } as TextStyle;
    const press = props.onClick ? () => props.onClick(makeEvent(props)) : undefined;
    if (inText) {
      const lead = r.leading ?? (r.text.fontSize !== undefined ? parent.leading : undefined);
      return (
        <RNText style={finishText(own, lead, r.tracking)} numberOfLines={r.lines} onPress={press} {...a11y(props)}>
          {props.children}
        </RNText>
      );
    }
    const c = cascade(parent, r, extraText);
    return (
      <InTextContext.Provider value={true}>
        <RNText
          style={{ ...(inRow ? { flexShrink: 1 } : null), ...textStyleOf(c), ...viewOnly(own) }}
          numberOfLines={r.lines}
          onPress={press}
          {...a11y(props)}
        >
          {props.children}
        </RNText>
      </InTextContext.Provider>
    );
  };
  C.displayName = name;
  (C as unknown as ElementType).__inline = true;
  return C as DomComponent;
}

const MONO = Platform.OS === "ios" ? "Menlo" : "monospace";

export const Span = inline("Span");
export const Strong = inline("Strong", "", { fontWeight: "700" });
export const B = inline("B", "", { fontWeight: "700" });
export const Em = inline("Em", "", { fontStyle: "italic" });
export const I = inline("I", "", { fontStyle: "italic" });
export const Small = inline("Small", "", { fontSize: 12 });
export const Code = inline("Code", "", { fontFamily: MONO });
export const Kbd = inline("Kbd", "", { fontFamily: MONO });
export const Mark = inline("Mark", "", { backgroundColor: "#fef08a" });
export const Abbr = inline("Abbr");
export const Time = inline("Time");
export const Sub = inline("Sub", "", { fontSize: 10 });
export const Sup = inline("Sup", "", { fontSize: 10 });

export function Br() {
  return <RNText>{"\n"}</RNText>;
}
(Br as unknown as ElementType).__inline = true;

// ---------------------------------------------------------------------------
// Links and buttons

function openHref(href: string | undefined) {
  if (!href) return;
  if (/^(https?:|mailto:|tel:|sms:)/i.test(href)) {
    Linking.openURL(href).catch(() => undefined);
    return;
  }
  if (href.startsWith("/media") || href.startsWith("/v1")) {
    Linking.openURL(apiUrl(href)).catch(() => undefined);
    return;
  }
  if (href.startsWith("#")) return;
  router.push(href as never);
}

interface PressOptions {
  onPress: () => void;
  disabled?: boolean;
}

/** Shared by <a> and <button>: inline inside text, a pressable box elsewhere. */
function Pressish(props: AnyProps & { __press: PressOptions | null; __defaults?: string }) {
  const { __press, __defaults, children, className, style, disabled } = props;
  const inText = useContext(InTextContext);
  const parent = useContext(TextContext);
  const inRow = useContext(RowContext);
  const r = resolveClasses(`${__defaults ?? ""} ${className ?? ""}`, { disabled: !!disabled });
  if (props.hidden || r.hidden) return null;
  const items = flatten(children);
  const boxy = BOX.test(className ?? "") || !items.every(isInline);

  if (inText && !boxy) {
    return (
      <RNText
        style={finishText({ ...r.view, ...inlineStyle(style) } as TextStyle, r.leading, r.tracking)}
        onPress={__press && !__press.disabled ? __press.onPress : undefined}
        suppressHighlighting={false}
        {...a11y(props)}
      >
        {children}
      </RNText>
    );
  }

  const c = cascade(parent, r);
  const content = layoutChildren(flow(children, { cascade: c, lines: r.lines, flexItems: r.flex || !!r.grid }), r);
  const base = { ...(inRow ? { flexShrink: 1 } : null), ...containerStyle(r), ...inlineStyle(style) } as ViewStyle;
  const node = __press ? (
    <Pressable
      style={({ pressed }) => [base, pressed && !__press.disabled ? { opacity: 0.7 } : null]}
      onPress={__press.disabled ? undefined : __press.onPress}
      disabled={__press.disabled}
      accessibilityRole={props.role === "link" ? "link" : "button"}
      accessibilityState={{ disabled: !!__press.disabled, selected: props["aria-selected"] ?? props["aria-current"] ? true : undefined }}
      hitSlop={6}
      {...a11y(props)}
    >
      {content}
    </Pressable>
  ) : (
    <View style={base} {...a11y(props)}>
      {content}
    </View>
  );
  const wrapped = (
    <RowContext.Provider value={r.row}>
      <TextContext.Provider value={c}>{node}</TextContext.Provider>
    </RowContext.Provider>
  );
  return inText ? <InTextContext.Provider value={false}>{wrapped}</InTextContext.Provider> : wrapped;
}
(Pressish as unknown as ElementType).__inline = true;

/**
 * Fur theme: buttons, and links styled as buttons, are full pills. Only the
 * small radii (rounded, -md, -lg) become pills; a pressable card keeps its
 * rounded-xl / -2xl corners.
 */
function pillify(className: string | undefined): string | undefined {
  if (!className) return className;
  // Button-sized padding only: a link or button laid out as a card (p-4 and
  // up) keeps its corners.
  const small = /(^|\s)(py-(0|0\.5|1|1\.5|2|2\.5|3)|p-(0\.5|1|1\.5|2|2\.5))(\s|$)/.test(className);
  const large = /(^|\s)(p|py)-(3\.5|[4-9]|1\d)(\s|$)/.test(className);
  if (!small || large) return className;
  return className.replace(/(^|\s)rounded(-md|-lg)?(?=\s|$)/g, "$1rounded-full");
}

export function A(props: DomProps) {
  const { href, onClick, download: _download, target: _target, rel: _rel, ...rest } = props;
  return (
    <Pressish
      {...rest}
      className={pillify(rest.className)}
      __press={{
        onPress: () => {
          let prevented = false;
          if (onClick) {
            const ev = makeEvent(props, { preventDefault: () => (prevented = true) });
            onClick(ev);
          }
          if (!prevented) openHref(href);
        },
      }}
    />
  );
}
(A as unknown as ElementType).__inline = true;

export function Button(props: DomProps) {
  const form = useContext(FormContext);
  const { onClick, type, disabled, ...rest } = props;
  const submits = !!form && (type === "submit" || (type === undefined && !onClick));
  const press: PressOptions | null =
    onClick || submits
      ? {
          disabled: !!disabled,
          onPress: () => {
            let prevented = false;
            onClick?.(makeEvent(props, { preventDefault: () => (prevented = true) }));
            if (submits && !prevented) form!.submit();
          },
        }
      : null;
  return <Pressish {...rest} className={pillify(rest.className)} disabled={disabled} __press={press} />;
}
(Button as unknown as ElementType).__inline = true;

// ---------------------------------------------------------------------------
// Images and SVG

function imageSource(uri: string) {
  // Photos served by our API go through the same tunnel as API calls.
  return uri.startsWith(API_ORIGIN) ? { uri, headers: API_HEADERS } : { uri };
}

/** CSS `object-position: X% Y%` and `transform: scale(z)` -> expo-image props. */
function imageStyleParts(style: unknown): { contentPosition?: { left: string; top: string }; transform?: { scale: number }[]; transformOrigin?: string } {
  if (!style || typeof style !== "object") return {};
  const st = style as Record<string, unknown>;
  const out: ReturnType<typeof imageStyleParts> = {};
  if (typeof st.objectPosition === "string") {
    const [left, top] = st.objectPosition.split(/\s+/);
    out.contentPosition = { left: left ?? "50%", top: top ?? left ?? "50%" };
  }
  if (typeof st.transform === "string") {
    const m = st.transform.match(/scale\(([\d.]+)\)/);
    if (m) out.transform = [{ scale: Number(m[1]) }];
  }
  if (typeof st.transformOrigin === "string") out.transformOrigin = st.transformOrigin;
  return out;
}

export function Img({ src, alt, className, style, width, height, onError, onLoad, contentPosition, ...rest }: DomProps) {
  // A browser sizes an <img> from the picture's own proportions when only its
  // width is set ("w-full max-h-96"). React Native gives such an image zero
  // height, so it vanished. Learn the proportions when it loads instead.
  const [naturalRatio, setNaturalRatio] = useState<number | null>(null);
  const r = resolveClasses(className);
  if (r.hidden || rest.hidden) return null;
  const parts = imageStyleParts(style);
  const size: Record<string, number | string> = {};
  if (width && !r.view.width) size.width = Number(width);
  if (height && !r.view.height) size.height = Number(height);
  const inline = inlineStyle(style);
  const hasHeight =
    size.height !== undefined || r.view.height !== undefined || inline.height !== undefined || r.view.aspectRatio !== undefined || inline.aspectRatio !== undefined;
  if (!hasHeight) {
    if (size.width === undefined && r.view.width === undefined && inline.width === undefined) size.width = "100%";
    (size as Record<string, unknown>).aspectRatio = naturalRatio ?? 4 / 3;
  }
  return (
    <ExpoImage
      source={src ? imageSource(apiUrl(String(src))) : undefined}
      accessibilityLabel={alt}
      contentFit={r.objectFit ?? "cover"}
      contentPosition={contentPosition ?? parts.contentPosition}
      style={{ ...size, ...viewOnly(r.view), ...inlineStyle(style), transform: parts.transform ?? (style as AnyProps | undefined)?.transform, transformOrigin: parts.transformOrigin } as never}
      onError={onError ? () => onError(makeEvent({ src })) : undefined}
      onLoad={(event) => {
        const { width: w, height: h } = event.source ?? {};
        if (w && h) setNaturalRatio(w / h);
        onLoad?.(makeEvent({ src }));
      }}
    />
  );
}

export function Svg({ className, children, width, height, style, viewBox, fill, stroke, strokeWidth, xmlns: _xmlns, "aria-hidden": _hidden, role: _role, focusable: _focusable, ...rest }: DomProps) {
  const parent = useContext(TextContext);
  const r = resolveClasses(className);
  if (r.hidden) return null;
  const color = (r.text.color as string | undefined) ?? (parent.style.color as string | undefined) ?? "#241A14";
  const w = (r.view.width as number | undefined) ?? (width !== undefined ? Number(width) : 24);
  const h = (r.view.height as number | undefined) ?? (height !== undefined ? Number(height) : w);
  const { width: _w, height: _h, color: _c, ...box } = viewOnly(r.view) as Record<string, unknown>;
  return (
    <SvgBase
      width={w}
      height={h}
      viewBox={viewBox}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      color={color}
      style={{ ...(box as ViewStyle), ...inlineStyle(style) }}
      accessibilityLabel={rest["aria-label"]}
      {...presentation(rest)}
    >
      {children}
    </SvgBase>
  );
}

function presentation(props: AnyProps): AnyProps {
  const out: AnyProps = {};
  for (const key of ["strokeLinecap", "strokeLinejoin", "strokeOpacity", "fillOpacity", "opacity", "fillRule", "strokeDasharray"]) {
    if (props[key] !== undefined) out[key] = props[key];
  }
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function svgPart(Component: React.ComponentType<any>): DomComponent {
  return function Part({ className: _className, ...props }: DomProps) {
    return <Component {...props} />;
  };
}
export const Path = svgPart(SvgPath);
export const Circle = svgPart(SvgCircle);
export const Rect = svgPart(SvgRect);
export const Line = svgPart(SvgLine);
export const Polyline = svgPart(SvgPolyline);
export const Polygon = svgPart(SvgPolygon);
export const G = svgPart(SvgG);
export const Ellipse = svgPart(SvgEllipse);

// ---------------------------------------------------------------------------
// Form controls

function useRequired(props: AnyProps, getValue: () => string | boolean | null, describe?: string) {
  const form = useContext(FormContext);
  const id = useId();
  const latest = useRef(getValue);
  latest.current = getValue;
  const { required, minLength, type, name, placeholder } = props;
  const label = describe ?? props["aria-label"] ?? placeholder ?? name ?? "a required field";
  useEffect(() => {
    if (!form) return;
    return form.register(id, () => {
      const value = latest.current();
      if (required && (value === "" || value === null || value === false)) return `Please fill in ${String(label).toLowerCase()}.`;
      if (typeof value === "string" && value) {
        if (minLength && value.length < Number(minLength)) return `${label} must be at least ${minLength} characters.`;
        if (type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Please enter a valid email address.";
      }
      return null;
    });
  }, [form, id, required, minLength, type, label]);
}

const CONTROL_TEXT_DROP = new Set(["lineHeight"]);

function controlStyle(r: Resolved, parent: TextCascade, style: unknown): TextStyle {
  const merged: Record<string, unknown> = { ...parent.style, ...r.view, ...inlineStyle(style) };
  for (const k of CONTROL_TEXT_DROP) delete merged[k];
  return withFont(merged as TextStyle, true);
}

const KEYBOARD: Record<string, "email-address" | "numeric" | "decimal-pad" | "phone-pad" | "url" | "default"> = {
  email: "email-address",
  number: "decimal-pad",
  tel: "phone-pad",
  url: "url",
};

export interface InputHandle {
  focus: () => void;
  blur: () => void;
  click: () => void;
  select: () => void;
  value: string;
  files: DeviceFile[] | null;
  checked: boolean;
  scrollIntoView: () => void;
}

function eventFor(props: AnyProps, values: AnyProps): ShimEvent {
  const target = { name: props.name, id: props.id, type: props.type, ...values };
  return makeEvent(target);
}

export const Input = forwardRef<InputHandle, AnyProps>(function Input(props, ref): ReactElement | null {
  const type = (props.type ?? "text") as string;
  if (type === "checkbox" || type === "radio") return <CheckInput {...props} ref={ref} />;
  if (type === "file") return <FileInput {...props} ref={ref} />;
  if (type === "date" || type === "time" || type === "datetime-local" || type === "month") {
    return <DateInput {...props} ref={ref} />;
  }
  if (type === "hidden") return null;
  return <TextField {...props} ref={ref} />;
}) as unknown as DomComponent;

const TextField = forwardRef<InputHandle, AnyProps>(function TextField(props, ref) {
  const {
    type = "text",
    value,
    defaultValue,
    onChange,
    onBlur,
    onFocus,
    onKeyDown,
    placeholder,
    disabled,
    readOnly,
    maxLength,
    autoFocus,
    autoComplete,
    className,
    style,
    multiline,
    rows,
    inputMode,
    hidden,
  } = props;
  const parent = useContext(TextContext);
  const form = useContext(FormContext);
  const r = resolveClasses(className, { disabled: !!disabled });
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [inner, setInner] = useState<string>(defaultValue !== undefined ? String(defaultValue) : "");
  const current = value !== undefined && value !== null ? String(value) : inner;
  const currentRef = useRef(current);
  currentRef.current = current;
  useRequired(props, () => currentRef.current);

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
    blur: () => inputRef.current?.blur(),
    click: () => inputRef.current?.focus(),
    select: () => inputRef.current?.focus(),
    scrollIntoView: () => undefined,
    get value() {
      return currentRef.current;
    },
    set value(next: string) {
      setInner(next);
    },
    files: null,
    checked: false,
  }));

  if (hidden || r.hidden) return null;
  const keyboard = KEYBOARD[type] ?? (inputMode === "numeric" ? "number-pad" : inputMode === "decimal" ? "decimal-pad" : inputMode === "email" ? "email-address" : "default");
  const isMulti = !!multiline;
  const textStyle = controlStyle(r, parent, style);
  return (
    <TextInput
      ref={inputRef}
      value={current}
      onChangeText={(text) => {
        if (value === undefined) setInner(text);
        onChange?.(eventFor(props, { value: text }));
      }}
      onBlur={onBlur ? () => onBlur(eventFor(props, { value: currentRef.current })) : undefined}
      onFocus={onFocus ? () => onFocus(eventFor(props, { value: currentRef.current })) : undefined}
      onSubmitEditing={
        isMulti
          ? undefined
          : () => {
              let prevented = false;
              onKeyDown?.(
                makeEvent({ value: currentRef.current, name: props.name }, { key: "Enter", preventDefault: () => (prevented = true) }),
              );
              if (!prevented && form && !onKeyDown) form.submit();
            }
      }
      submitBehavior={isMulti ? "newline" : "blurAndSubmit"}
      placeholder={placeholder}
      placeholderTextColor={r.placeholderColor ?? "#A8968A"}
      editable={!disabled && !readOnly}
      maxLength={maxLength ? Number(maxLength) : undefined}
      autoFocus={autoFocus}
      secureTextEntry={type === "password"}
      keyboardType={keyboard}
      autoCapitalize={type === "email" || type === "password" || type === "url" || autoComplete === "username" ? "none" : "sentences"}
      autoCorrect={!(type === "email" || type === "password" || type === "url")}
      textContentType={type === "password" ? (autoComplete === "new-password" ? "newPassword" : "password") : type === "email" ? "emailAddress" : undefined}
      multiline={isMulti}
      numberOfLines={isMulti ? Number(rows ?? 4) : undefined}
      textAlignVertical={isMulti ? "top" : "center"}
      style={[
        { paddingVertical: 8 },
        textStyle,
        isMulti ? { minHeight: Number(rows ?? 4) * 20 + 16 } : null,
        disabled ? { opacity: 0.7 } : null,
      ]}
      {...a11y(props)}
    />
  );
});

export const Textarea = forwardRef<InputHandle, AnyProps>(function Textarea(props, ref) {
  return <TextField {...props} ref={ref} type="text" multiline />;
}) as unknown as DomComponent;

const CheckInput = forwardRef<InputHandle, AnyProps>(function CheckInput(props, ref) {
  const { type, checked, defaultChecked, onChange, disabled, className, value, hidden } = props;
  const label = useContext(LabelContext);
  const [inner, setInner] = useState(!!defaultChecked);
  const isChecked = checked !== undefined ? !!checked : inner;
  const latest = useRef(isChecked);
  latest.current = isChecked;
  useRequired(props, () => latest.current);
  const toggle = useCallback(() => {
    if (disabled) return;
    const next = type === "radio" ? true : !latest.current;
    if (checked === undefined) setInner(next);
    onChange?.(eventFor(props, { checked: next, value: value ?? "on" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled, type, checked, onChange, value, props.name]);
  useEffect(() => {
    if (!label) return;
    label.setToggle(toggle);
    return () => label.setToggle(null);
  }, [label, toggle]);
  useImperativeHandle(ref, () => ({
    focus: () => undefined,
    blur: () => undefined,
    click: toggle,
    select: () => undefined,
    scrollIntoView: () => undefined,
    value: String(value ?? "on"),
    files: null,
    get checked() {
      return latest.current;
    },
  }));
  const r = resolveClasses(className);
  if (hidden || r.hidden) return null;
  const size = (r.view.width as number | undefined) ?? 18;
  const round = type === "radio";
  return (
    <Pressable
      onPress={toggle}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole={round ? "radio" : "checkbox"}
      accessibilityState={{ checked: isChecked, disabled: !!disabled }}
      style={{
        width: size,
        height: size,
        borderRadius: round ? size / 2 : 4,
        borderWidth: 1.5,
        borderColor: isChecked ? "#B4531A" : "#A8968A",
        backgroundColor: isChecked && !round ? "#B4531A" : "#FFFDF9",
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.5 : 1,
        marginTop: r.view.marginTop as number | undefined,
      }}
      {...a11y(props)}
    >
      {isChecked &&
        (round ? (
          <View style={{ width: size / 2, height: size / 2, borderRadius: size / 4, backgroundColor: "#B4531A" }} />
        ) : (
          <SvgBase width={size * 0.7} height={size * 0.7} viewBox="0 0 24 24" fill="none" stroke="#FFFDF9" strokeWidth={3.5}>
            <SvgPath d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
          </SvgBase>
        ))}
    </Pressable>
  );
});

function acceptsImagesOnly(accept: string | undefined): boolean {
  if (!accept) return false;
  const parts = accept.split(",").map((p) => p.trim().toLowerCase());
  return parts.length > 0 && parts.every((p) => p.startsWith("image/") || /^\.(jpe?g|png|webp|heic|gif)$/.test(p));
}

/** Open the right picker for an `accept` string. Resolves null when cancelled. */
export async function pickFile(accept?: string): Promise<DeviceFile | null> {
  if (acceptsImagesOnly(accept)) {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9 });
    if (result.canceled || !result.assets?.length) return null;
    const asset = result.assets[0];
    return deviceFile(asset.uri, asset.fileName, asset.mimeType ?? "image/jpeg", asset.fileSize);
  }
  const types = accept
    ? accept
        .split(",")
        .map((p) => p.trim())
        .map((p) => (p === ".pdf" ? "application/pdf" : p.startsWith(".") ? "*/*" : p))
    : ["*/*"];
  const result = await DocumentPicker.getDocumentAsync({ type: types, copyToCacheDirectory: true });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  return deviceFile(asset.uri, asset.name, asset.mimeType, asset.size);
}

/** Ask for a photo from the camera. Resolves null when cancelled or refused. */
export async function takePhoto(): Promise<DeviceFile | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return null;
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.9 });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  return deviceFile(asset.uri, asset.fileName, asset.mimeType ?? "image/jpeg", asset.fileSize);
}

function fileList(files: DeviceFile[]) {
  const list = [...files] as DeviceFile[] & { item: (i: number) => DeviceFile | null };
  list.item = (i: number) => list[i] ?? null;
  return list;
}

const FileInput = forwardRef<InputHandle, AnyProps>(function FileInput(props, ref) {
  const { accept, onChange, disabled, className, hidden, capture } = props;
  const [chosen, setChosen] = useState<DeviceFile | null>(null);
  const chosenRef = useRef<DeviceFile | null>(null);
  chosenRef.current = chosen;
  useRequired(props, () => (chosenRef.current ? chosenRef.current.name : ""), "a file");
  const open = useCallback(async () => {
    if (disabled) return;
    let file: DeviceFile | null = null;
    if (acceptsImagesOnly(accept) && Platform.OS !== "web") {
      file = await new Promise<DeviceFile | null>((resolve) => {
        if (capture) {
          takePhoto().then(resolve);
          return;
        }
        Alert.alert("Add a photo", undefined, [
          { text: "Take photo", onPress: () => takePhoto().then(resolve) },
          { text: "Choose from library", onPress: () => pickFile(accept).then(resolve) },
          { text: "Cancel", style: "cancel", onPress: () => resolve(null) },
        ]);
      });
    } else {
      file = await pickFile(accept);
    }
    if (!file) return;
    setChosen(file);
    onChange?.(eventFor(props, { files: fileList([file]), value: file.name }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accept, capture, disabled, onChange]);
  useImperativeHandle(ref, () => ({
    focus: () => undefined,
    blur: () => undefined,
    click: () => {
      void open();
    },
    select: () => undefined,
    scrollIntoView: () => undefined,
    get value() {
      return chosenRef.current?.name ?? "";
    },
    set value(next: string) {
      if (!next) setChosen(null);
    },
    get files() {
      return chosenRef.current ? fileList([chosenRef.current]) : null;
    },
    checked: false,
  }));
  const r = resolveClasses(className);
  const label = useContext(LabelContext);
  useEffect(() => {
    if (!label) return;
    label.setToggle(() => void open());
    return () => label.setToggle(null);
  }, [label, open]);
  if (hidden || r.hidden || /\b(sr-only|hidden)\b/.test(className ?? "")) return null;
  return (
    <Pressable
      onPress={() => void open()}
      disabled={disabled}
      style={{
        borderWidth: 1,
        borderColor: "rgba(107,66,38,0.22)",
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        backgroundColor: "#FFFDF9",
        opacity: disabled ? 0.6 : 1,
      }}
      {...a11y(props)}
    >
      <RNText style={withFont({ fontSize: 14, color: chosen ? "#241A14" : "#B4531A" }, true)} numberOfLines={1}>
        {chosen ? chosen.name : "Choose file\u2026"}
      </RNText>
    </Pressable>
  );
});

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function parseValue(type: string, value: string): Date | null {
  if (!value) return null;
  if (type === "time") {
    const [h, m] = value.split(":").map(Number);
    if (Number.isNaN(h)) return null;
    const d = new Date();
    d.setHours(h, m || 0, 0, 0);
    return d;
  }
  if (type === "month") {
    const [y, mo] = value.split("-").map(Number);
    return new Date(y, (mo || 1) - 1, 1);
  }
  if (type === "date") {
    const [y, mo, d] = value.split("-").map(Number);
    if (!y) return null;
    return new Date(y, (mo || 1) - 1, d || 1);
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatValue(type: string, d: Date): string {
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (type === "time") return time;
  if (type === "month") return date.slice(0, 7);
  if (type === "datetime-local") return `${date}T${time}`;
  return date;
}

function displayValue(type: string, value: string): string {
  const d = parseValue(type, value);
  if (!d) return value;
  if (type === "time") return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  if (type === "month") return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  if (type === "datetime-local") return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  return d.toLocaleDateString(undefined, { dateStyle: "medium" });
}

const DateInput = forwardRef<InputHandle, AnyProps>(function DateInput(props, ref) {
  const { type, value, defaultValue, onChange, min, max, disabled, className, style, placeholder, hidden } = props;
  const parent = useContext(TextContext);
  const [inner, setInner] = useState<string>(defaultValue ?? "");
  const current = value !== undefined && value !== null ? String(value) : inner;
  const currentRef = useRef(current);
  currentRef.current = current;
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(new Date());
  useRequired(props, () => currentRef.current);

  const commit = (d: Date) => {
    const next = formatValue(type, d);
    if (value === undefined) setInner(next);
    onChange?.(eventFor(props, { value: next }));
  };
  const minDate = min ? parseValue(type === "time" ? "date" : type, String(min)) ?? undefined : undefined;
  const maxDate = max ? parseValue(type === "time" ? "date" : type, String(max)) ?? undefined : undefined;

  const open = () => {
    if (disabled) return;
    const start = parseValue(type, currentRef.current) ?? new Date();
    if (Platform.OS === "android") {
      const pickTime = (base: Date) =>
        DateTimePickerAndroid.open({
          value: base,
          mode: "time",
          is24Hour: true,
          onChange: (event, picked) => {
            if (event.type === "set" && picked) commit(picked);
          },
        });
      if (type === "time") {
        pickTime(start);
        return;
      }
      DateTimePickerAndroid.open({
        value: start,
        mode: "date",
        minimumDate: type === "time" ? undefined : minDate,
        maximumDate: type === "time" ? undefined : maxDate,
        onChange: (event, picked) => {
          if (event.type !== "set" || !picked) return;
          if (type === "datetime-local") {
            const merged = new Date(picked);
            merged.setHours(start.getHours(), start.getMinutes());
            pickTime(merged);
          } else commit(picked);
        },
      });
      return;
    }
    setDraft(start);
    setIosOpen(true);
  };

  useImperativeHandle(ref, () => ({
    focus: open,
    blur: () => setIosOpen(false),
    click: open,
    select: open,
    scrollIntoView: () => undefined,
    get value() {
      return currentRef.current;
    },
    set value(next: string) {
      setInner(next);
    },
    files: null,
    checked: false,
    showPicker: open,
  }));

  const r = resolveClasses(className, { disabled: !!disabled });
  if (hidden || r.hidden) return null;

  if (Platform.OS === "web") {
    // react-native-web has no native picker; a typed field keeps the format.
    return <TextField {...props} type="text" placeholder={placeholder ?? (type === "time" ? "HH:MM" : "YYYY-MM-DD")} />;
  }

  const textStyle = controlStyle(r, parent, style);
  return (
    <>
      <Pressable onPress={open} disabled={disabled} style={[{ paddingVertical: 8, justifyContent: "center" }, viewOnly(textStyle), disabled ? { opacity: 0.6 } : null]} {...a11y(props)}>
        <RNText style={withFont({ fontSize: (textStyle.fontSize as number) ?? 14, color: current ? (textStyle.color as string) ?? "#241A14" : "#A8968A" }, true)}>
          {current ? displayValue(type, current) : placeholder ?? (type === "time" ? "Select a time" : "Select a date")}
        </RNText>
      </Pressable>
      {Platform.OS === "ios" && (
        <RNModal transparent visible={iosOpen} animationType="fade" onRequestClose={() => setIosOpen(false)}>
          <Pressable style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.4)", justifyContent: "flex-end" }} onPress={() => setIosOpen(false)}>
            <Pressable style={{ backgroundColor: "#FFFDF9", borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingBottom: 24 }} onPress={() => undefined}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", padding: 16 }}>
                <RNText style={withFont({ color: "#76655A", fontSize: 16 }, true)} onPress={() => setIosOpen(false)}>
                  Cancel
                </RNText>
                <RNText
                  style={{ color: "#B4531A", fontSize: 16, fontWeight: "600" }}
                  onPress={() => {
                    commit(draft);
                    setIosOpen(false);
                  }}
                >
                  Done
                </RNText>
              </View>
              <DateTimePicker
                value={draft}
                mode={type === "time" ? "time" : type === "datetime-local" ? "datetime" : "date"}
                display={type === "time" ? "spinner" : "inline"}
                minimumDate={type === "time" ? undefined : minDate}
                maximumDate={type === "time" ? undefined : maxDate}
                onChange={(_event, picked) => picked && setDraft(picked)}
              />
            </Pressable>
          </Pressable>
        </RNModal>
      )}
    </>
  );
});

// ---------------------------------------------------------------------------
// <select>

interface OptionItem {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
}

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node.props as AnyProps).children);
  return "";
}

function collectOptions(children: ReactNode, group?: string): OptionItem[] {
  const out: OptionItem[] = [];
  for (const child of flatten(children)) {
    if (!isValidElement(child)) continue;
    const p = child.props as AnyProps;
    if (child.type === Optgroup) out.push(...collectOptions(p.children, p.label));
    else if (child.type === Option) {
      const label = textOf(p.children);
      out.push({ value: p.value !== undefined ? String(p.value) : label, label, disabled: p.disabled, group });
    } else if (p.children) out.push(...collectOptions(p.children, group));
  }
  return out;
}

export function Option(_props: DomProps): ReactElement | null {
  return null;
}
export function Optgroup(_props: DomProps): ReactElement | null {
  return null;
}

export const Select = forwardRef<InputHandle, AnyProps>(function Select(props, ref) {
  const { value, defaultValue, onChange, disabled, className, style, children, hidden } = props;
  const parent = useContext(TextContext);
  const options = collectOptions(children);
  const [inner, setInner] = useState<string>(defaultValue !== undefined ? String(defaultValue) : options[0]?.value ?? "");
  const current = value !== undefined && value !== null ? String(value) : inner;
  const currentRef = useRef(current);
  currentRef.current = current;
  const [open, setOpen] = useState(false);
  useRequired(props, () => currentRef.current);
  useImperativeHandle(ref, () => ({
    focus: () => setOpen(true),
    blur: () => setOpen(false),
    click: () => setOpen(true),
    select: () => setOpen(true),
    scrollIntoView: () => undefined,
    get value() {
      return currentRef.current;
    },
    set value(next: string) {
      setInner(next);
    },
    files: null,
    checked: false,
  }));
  const r = resolveClasses(className, { disabled: !!disabled });
  if (hidden || r.hidden) return null;
  const selected = options.find((o) => o.value === current);
  const textStyle = controlStyle(r, parent, style);
  return (
    <>
      <Pressable
        onPress={() => !disabled && setOpen(true)}
        disabled={disabled}
        style={[{ paddingVertical: 8, flexDirection: "row", alignItems: "center" }, viewOnly(textStyle), disabled ? { opacity: 0.6 } : null]}
        accessibilityRole="combobox"
        {...a11y(props)}
      >
        <RNText style={withFont({ flex: 1, fontSize: (textStyle.fontSize as number) ?? 14, color: (textStyle.color as string) ?? "#241A14" }, true)} numberOfLines={1}>
          {selected?.label ?? ""}
        </RNText>
        <SvgBase width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#76655A" strokeWidth={2}>
          <SvgPath d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </SvgBase>
      </Pressable>
      <RNModal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.45)", justifyContent: "center", padding: 24 }} onPress={() => setOpen(false)}>
          <Pressable style={{ backgroundColor: "#FFFDF9", borderRadius: 16, maxHeight: "75%", overflow: "hidden" }} onPress={() => undefined}>
            <ScrollView>
              {options.map((option, i) => {
                const showGroup = option.group && option.group !== options[i - 1]?.group;
                const active = option.value === current;
                return (
                  <View key={`${option.group ?? ""}:${option.value}:${i}`}>
                    {showGroup && (
                      <RNText style={withFont({ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, fontSize: 12, fontWeight: "600", color: "#76655A", textTransform: "uppercase" }, true)}>
                        {option.group}
                      </RNText>
                    )}
                    <Pressable
                      disabled={option.disabled}
                      onPress={() => {
                        setOpen(false);
                        if (value === undefined) setInner(option.value);
                        if (option.value !== current) onChange?.(eventFor(props, { value: option.value }));
                      }}
                      style={({ pressed }) => ({
                        paddingHorizontal: 16,
                        paddingVertical: 14,
                        backgroundColor: active ? "#FBE7D4" : pressed ? "#FBF6EF" : "#FFFDF9",
                        opacity: option.disabled ? 0.4 : 1,
                      })}
                    >
                      <RNText style={withFont({ fontSize: 16, color: active ? "#B4531A" : "#241A14", fontWeight: active ? "600" : "400" }, true)}>
                        {option.label}
                      </RNText>
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </RNModal>
    </>
  );
}) as unknown as DomComponent;

/** Read the cascaded text colour, for code that draws its own icons. */
export function useTextColor(): string {
  return (useContext(TextContext).style.color as string) ?? "#241A14";
}

/** Render children as plain text in the current cascade. */
export function TextBlock({ children }: { children: ReactNode }) {
  const c = useContext(TextContext);
  return <TextRun items={flatten(children)} cascade={c} />;
}
