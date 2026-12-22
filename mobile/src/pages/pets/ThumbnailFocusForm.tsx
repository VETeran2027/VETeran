import { useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { PanResponder, View } from "react-native";
import { ApiError } from "../../api/client";
import { Button } from "../../components/ui";
import type { Animal } from "../../types";
import { Div, Form, Img, P, Span } from "@/dom/dom";

interface ThumbnailFocusFormProps {
  pet: Animal;
  onSubmit: (positionX: number, positionY: number, zoom: number) => Promise<void>;
  onCancel: () => void;
}

const clamp = (value: number) => Math.min(100, Math.max(0, value));
const clampZoom = (value: number) => Math.min(3, Math.max(1, value));

/**
 * Choose which part of the pet photo the thumbnail shows.
 *
 * Drag the photo to move the focus point; the zoom buttons replace the mouse
 * wheel and keyboard shortcuts of the web version.
 */
export default function ThumbnailFocusForm({ pet, onSubmit, onCancel }: ThumbnailFocusFormProps) {
  const [positionX, setPositionX] = useState(pet.photo_position_x);
  const [positionY, setPositionY] = useState(pet.photo_position_y);
  const [zoom, setZoom] = useState(pet.photo_zoom);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const frame = useRef({ width: 1, height: 1 });
  const start = useRef({ x: 50, y: 50 });
  const latest = useRef({ x: positionX, y: positionY, zoom });
  latest.current = { x: positionX, y: positionY, zoom };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          start.current = { x: latest.current.x, y: latest.current.y };
          setDragging(true);
        },
        onPanResponderMove: (_event, gesture) => {
          const sensitivity = 100 / latest.current.zoom;
          setPositionX(clamp(start.current.x - (gesture.dx / frame.current.width) * sensitivity));
          setPositionY(clamp(start.current.y - (gesture.dy / frame.current.height) * sensitivity));
        },
        onPanResponderRelease: () => setDragging(false),
        onPanResponderTerminate: () => setDragging(false),
      }),
    [],
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(Math.round(positionX), Math.round(positionY), Number(zoom.toFixed(2)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save the thumbnail.");
      setSubmitting(false);
    }
  };

  const resetCrop = () => {
    setPositionX(50);
    setPositionY(50);
    setZoom(1);
  };

  const changeZoom = (delta: number) => setZoom((current) => Number(clampZoom(current + delta).toFixed(2)));

  return (
    <Form onSubmit={handleSubmit} className="space-y-5">
      <View
        {...responder.panHandlers}
        accessibilityLabel="Thumbnail crop area"
        onLayout={(e) => {
          frame.current = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height };
        }}
        style={{
          position: "relative",
          width: "100%",
          aspectRatio: 5 / 2,
          overflow: "hidden",
          borderRadius: 8,
          backgroundColor: "#EFE2D1",
          borderWidth: 1,
          borderColor: "rgba(107,66,38,0.13)",
        }}
      >
        <Img
          src={pet.photo_url ?? ""}
          alt={`${pet.name} thumbnail preview`}
          className="h-full w-full object-cover"
          contentPosition={{ left: `${positionX}%`, top: `${positionY}%` }}
          style={{ transform: [{ scale: zoom }], transformOrigin: `${positionX}% ${positionY}%` }}
        />
        <Div className={`pointer-events-none absolute inset-0 ${dragging ? "opacity-100" : "opacity-0"}`}>
          <Span className="absolute inset-y-0 left-1/3 border-l border-white/70" />
          <Span className="absolute inset-y-0 left-2/3 border-l border-white/70" />
          <Span className="absolute inset-x-0 top-1/3 border-t border-white/70" />
          <Span className="absolute inset-x-0 top-2/3 border-t border-white/70" />
        </Div>
      </View>

      <Div className="flex items-center justify-center gap-3">
        <Button type="button" variant="secondary" size="sm" onClick={() => changeZoom(-0.1)} aria-label="Zoom out">
          −
        </Button>
        <Span className="w-16 text-center text-sm text-slate-600">{Math.round(zoom * 100)}%</Span>
        <Button type="button" variant="secondary" size="sm" onClick={() => changeZoom(0.1)} aria-label="Zoom in">
          +
        </Button>
      </Div>
      <P className="text-center text-xs text-slate-500">Drag the photo to choose what the thumbnail shows.</P>

      {error && (
        <P className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
          {error}
        </P>
      )}

      <Div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Button type="button" variant="ghost" onClick={resetCrop}>
          Reset
        </Button>
        <Div className="flex gap-3">
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Save thumbnail
          </Button>
        </Div>
      </Div>
    </Form>
  );
}
