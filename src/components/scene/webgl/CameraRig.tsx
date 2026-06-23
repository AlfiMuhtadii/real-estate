"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import { Vector3 } from "three";
import { getFocus, getFraming } from "@/components/scene/webgl/cameraFraming";
import type { Vec3 } from "@/lib/scene/math";
import type { SceneRuntimeConfig } from "@/lib/scene/types";

type CameraRigProps = {
  scene: SceneRuntimeConfig;
  reducedMotion: boolean;
  focusHotspotId: string | null;
};

/**
 * Typed, config-driven camera controller. GSAP drives interrupt-safe transitions
 * between named beats and hotspot focus; reduced motion snaps instantly. The
 * camera always looks at a tracked target (lerped via GSAP) — no abrupt jumps.
 */
export function CameraRig({ scene, reducedMotion, focusHotspotId }: CameraRigProps) {
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);

  const targetRef = useRef(new Vector3());
  const baseRef = useRef(new Vector3());
  const driftRef = useRef(false);
  const tweenRef = useRef<gsap.core.Tween | gsap.core.Timeline | null>(null);

  const setTarget = (target: Vec3) => {
    targetRef.current.set(target[0], target[1], target[2]);
  };

  const kill = () => {
    tweenRef.current?.kill();
    tweenRef.current = null;
    driftRef.current = false;
  };

  const settle = () => {
    baseRef.current.copy(camera.position);
    driftRef.current = !reducedMotion;
    invalidate();
  };

  // Intro / resting framing when the scene changes.
  useEffect(() => {
    const framing = getFraming(scene);
    kill();

    if (reducedMotion) {
      camera.position.set(framing.restEye[0], framing.restEye[1], framing.restEye[2]);
      setTarget(framing.restTarget);
      camera.lookAt(targetRef.current);
      invalidate();
      return;
    }

    camera.position.set(framing.introEye[0], framing.introEye[1], framing.introEye[2]);
    setTarget(framing.introTarget);

    const duration = Math.max(1.2, (scene.defaultCameraPath?.durationMs ?? 4200) / 1000);
    const timeline = gsap.timeline({
      onUpdate: () => invalidate(),
      onComplete: () => settle(),
    });
    timeline.to(
      camera.position,
      {
        x: framing.restEye[0],
        y: framing.restEye[1],
        z: framing.restEye[2],
        duration,
        ease: "power2.inOut",
      },
      0,
    );
    timeline.to(
      targetRef.current,
      {
        x: framing.restTarget[0],
        y: framing.restTarget[1],
        z: framing.restTarget[2],
        duration,
        ease: "power2.inOut",
      },
      0,
    );
    tweenRef.current = timeline;

    return () => {
      kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, reducedMotion]);

  // Hotspot focus / return to rest.
  useEffect(() => {
    const hotspot = focusHotspotId
      ? scene.hotspots.find((item) => item.id === focusHotspotId)
      : undefined;

    const framing = getFraming(scene);
    const destination = hotspot
      ? getFocus(scene, hotspot.position)
      : { eye: framing.restEye, target: framing.restTarget };

    kill();

    if (reducedMotion) {
      camera.position.set(destination.eye[0], destination.eye[1], destination.eye[2]);
      setTarget(destination.target);
      camera.lookAt(targetRef.current);
      invalidate();
      return;
    }

    const timeline = gsap.timeline({
      onUpdate: () => invalidate(),
      onComplete: () => settle(),
    });
    timeline.to(
      camera.position,
      {
        x: destination.eye[0],
        y: destination.eye[1],
        z: destination.eye[2],
        duration: 1.4,
        ease: "power3.inOut",
      },
      0,
    );
    timeline.to(
      targetRef.current,
      {
        x: destination.target[0],
        y: destination.target[1],
        z: destination.target[2],
        duration: 1.4,
        ease: "power3.inOut",
      },
      0,
    );
    tweenRef.current = timeline;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusHotspotId]);

  useFrame((state) => {
    if (driftRef.current && !reducedMotion) {
      const t = state.clock.elapsedTime;
      camera.position.x = baseRef.current.x + Math.sin(t * 0.25) * 0.4;
      camera.position.z = baseRef.current.z + Math.cos(t * 0.25) * 0.25;
    }
    camera.lookAt(targetRef.current);
  });

  return null;
}
