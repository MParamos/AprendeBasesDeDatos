/**
 * @file End-to-end Playwright test runner for Aprende Bases de Datos.
 */

import { withE2eEnvironment, type E2eSpec } from "./e2e/helpers";
import { phase0ShellMapSpec } from "./e2e/phase0-shell-map.e2e";
import { phase2ZipResumeSpec } from "./e2e/phase2-zip-resume.e2e";
import { phase3World1Spec } from "./e2e/phase3-world1.e2e";
import { phase4Worlds2And3Spec } from "./e2e/phase4-worlds2-3.e2e";
import { phase5Worlds4And5Spec } from "./e2e/phase5-worlds4-5.e2e";
import { phase6CorrectorSpec } from "./e2e/phase6-corrector.e2e";
import { phase7RecoveryPinIdleSpec } from "./e2e/phase7-recovery-pin-idle.e2e";

const ALL_SPECS: readonly E2eSpec[] = [
  phase0ShellMapSpec,
  phase2ZipResumeSpec,
  phase3World1Spec,
  phase4Worlds2And3Spec,
  phase5Worlds4And5Spec,
  phase6CorrectorSpec,
  phase7RecoveryPinIdleSpec,
];

async function main(): Promise<void> {
  const filters = process.argv.slice(2).map((arg) => arg.trim().toLowerCase()).filter(Boolean);
  const selectedSpecs =
    filters.length === 0
      ? ALL_SPECS
      : ALL_SPECS.filter((spec) =>
          filters.some((filter) => spec.name.toLowerCase().includes(filter)),
        );

  if (selectedSpecs.length === 0) {
    throw new Error(
      `No E2E spec matches [${filters.join(", ")}]. Available: ${ALL_SPECS.map((s) => s.name).join(", ")}`,
    );
  }

  await withE2eEnvironment(async (env) => {
    for (const spec of selectedSpecs) {
      await spec.run(env);
    }
  });

  console.log(
    `[E2E] ALL ASSERTIONS PASSED (${selectedSpecs.length}/${ALL_SPECS.length} specs, 0 errors, 0 privacy leaks).`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
