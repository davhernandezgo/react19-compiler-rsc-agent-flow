import { WorkflowDesignerShell } from "@/components/WorkflowDesignerShell";
import { getAppContainer } from "@/infrastructure/container";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const container = getAppContainer();
  const [blueprints, recentReports] = await Promise.all([
    container.manageBlueprints.listBlueprints(),
    container.manageBlueprints.listRecentReports(8),
  ]);

  const firstBlueprint = blueprints[0];
  const initialValidation = firstBlueprint
    ? container.validator.execute(firstBlueprint)
    : null;

  return (
    <main className="min-h-screen flex flex-col">
      <WorkflowDesignerShell
        initialBlueprints={blueprints}
        initialReports={recentReports}
        initialTopology={initialValidation?.topology ?? null}
      />
    </main>
  );
}
