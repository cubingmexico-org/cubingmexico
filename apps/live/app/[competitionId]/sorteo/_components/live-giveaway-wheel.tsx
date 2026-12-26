"use client";

import type { RefObject } from "react";
import {
  wheelSliceAngle,
  wheelSliceFill,
  wheelSliceText,
  wheelShowsLabels,
} from "@/lib/giveaway-wheel";
import type { GiveawayPerson } from "@/lib/giveaway";

const SIZE = 400;
const CENTER = SIZE / 2;
const RADIUS = 188;
const HUB_RADIUS = 78;
const LABEL_RADIUS = 132;
const ID_LABEL_RADIUS = 150;

function polar(angleFromTop: number, radius: number): { x: number; y: number } {
  const radians = ((angleFromTop - 90) * Math.PI) / 180;
  return {
    x: CENTER + radius * Math.cos(radians),
    y: CENTER + radius * Math.sin(radians),
  };
}

function slicePath(index: number, count: number): string {
  const slice = wheelSliceAngle(count);
  const start = polar(index * slice, RADIUS);
  const end = polar((index + 1) * slice, RADIUS);
  const largeArc = slice > 180 ? 1 : 0;
  return `M ${CENTER} ${CENTER} L ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

export function LiveGiveawayWheel({
  people,
  rotation,
  spinning,
  durationMs,
  winnerId,
  spinRef,
}: {
  people: GiveawayPerson[];
  rotation: number;
  spinning: boolean;
  durationMs: number;
  winnerId: number | null;
  spinRef?: RefObject<HTMLDivElement | null>;
}) {
  const count = people.length;
  const showNames = wheelShowsLabels(count);
  const labelRadius = showNames ? LABEL_RADIUS : ID_LABEL_RADIUS;
  const fontSize = showNames
    ? count <= 12
      ? 13
      : count <= 24
        ? 11
        : count <= 32
          ? 8.5
          : 7.5
    : count <= 64
      ? 6.5
      : count <= 90
        ? 5.5
        : 5;

  return (
    <div className="relative mx-auto aspect-square w-[min(72vw,56vh,34rem)]">
      <div
        aria-hidden
        className="absolute left-1/2 top-0 z-10 h-0 w-0 -translate-x-1/2 border-x-[12px] border-t-[22px] border-x-transparent border-t-[#9a002b]"
      />
      <div
        ref={spinRef}
        className="h-full w-full"
        style={{
          transform: `rotate(${rotation}deg)`,
          transition: spinning
            ? `transform ${durationMs}ms cubic-bezier(0.12, 0.7, 0.08, 1)`
            : "none",
        }}
      >
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="h-full w-full drop-shadow-[0_0_40px_rgba(0,0,0,0.45)]"
          role="img"
          aria-label="Ruleta del sorteo"
        >
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS + 8}
            fill="#18181b"
            stroke="#3f3f46"
            strokeWidth="6"
          />
          {count === 0 ? (
            <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="#27272a" />
          ) : (
            people.map((person, index) => {
              const mid = (index + 0.5) * wheelSliceAngle(count);
              const label = polar(mid, labelRadius);
              const flip = mid > 90 && mid < 270;
              const labelRotation = flip ? mid - 90 : mid + 90;
              const fill = wheelSliceFill(
                index,
                count,
                winnerId === person.wcaUserId,
              );
              const text = wheelSliceText(person, count);
              return (
                <g key={person.wcaUserId}>
                  {count === 1 ? (
                    <circle
                      cx={CENTER}
                      cy={CENTER}
                      r={RADIUS}
                      fill={fill}
                      stroke="#18181b"
                      strokeWidth="1.2"
                    />
                  ) : (
                    <path
                      d={slicePath(index, count)}
                      fill={fill}
                      stroke="#18181b"
                      strokeWidth={count > 40 ? 0.6 : 1.2}
                    />
                  )}
                  {text ? (
                    <text
                      x={label.x}
                      y={label.y}
                      fill="#fafafa"
                      fontSize={fontSize}
                      fontWeight={600}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${labelRotation} ${label.x} ${label.y})`}
                    >
                      {text}
                    </text>
                  ) : null}
                </g>
              );
            })
          )}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={HUB_RADIUS}
            fill="#09090b"
            stroke="#9a002b"
            strokeWidth="5"
          />
        </svg>
      </div>
    </div>
  );
}
