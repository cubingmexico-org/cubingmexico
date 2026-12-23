"use client";

import {
  RouteError,
  type RouteErrorProps,
} from "@workspace/shared/components/route-error";

export default function Error(props: RouteErrorProps) {
  return <RouteError {...props} />;
}
