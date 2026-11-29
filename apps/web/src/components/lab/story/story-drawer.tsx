'use client';

import type { LabStore } from '../lab-store';
import type { DrawerContent, DrawerKind } from './chapters';
import { ContactForm } from './drawers/contact-form';
import { ProjectsDrawer } from './drawers/projects-drawer';
import { RoleDrawer } from './drawers/role-drawer';
import { SkillsDrawer } from './drawers/skills-drawer';
import { LabDrawer } from './lab-drawer';

export function StoryDrawer({
  kind,
  kicker,
  content,
  store,
  onClose,
}: {
  kind: DrawerKind;
  kicker: string;
  content: DrawerContent;
  store: LabStore;
  onClose: () => void;
}) {
  const { name, skills, role, works } = content;
  const shared = { kind, kicker, onClose };
  switch (kind) {
    case 'skills':
      return (
        <LabDrawer {...shared} title="Skills">
          <SkillsDrawer skills={skills} />
        </LabDrawer>
      );
    case 'role':
      return role ? (
        <LabDrawer {...shared} title={role.organization}>
          <RoleDrawer role={role} />
        </LabDrawer>
      ) : null;
    case 'projects':
      return (
        <LabDrawer {...shared} title="Projects">
          <ProjectsDrawer works={works} />
        </LabDrawer>
      );
    case 'contact':
      return (
        <LabDrawer {...shared} title="Contact">
          <ContactForm firstName={name.trim().split(/\s+/u)[0]} store={store} />
        </LabDrawer>
      );
  }
}
