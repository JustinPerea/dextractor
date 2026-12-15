// EmptyState row, composed: Mantine has no empty-state component, so this one
// is built from Mantine's Stack, Title and Text and the Button row (Mantine's
// too when the adapter mounts it), with our EmptyStateProps.
import { Stack, Text, Title } from "@mantine/core";
import "@mantine/core/styles/Stack.layer.css";
import "@mantine/core/styles/Title.layer.css";
import "@mantine/core/styles/Text.layer.css";
import { Button } from "../Button/function.tsx";
import { MantineShell, bridge, part } from "../shared";
import styles from "./look.module.css";

export type EmptyStateProps = {
  title: string;
  body: string;
  actionLabel: string;
  forceState?: string;
};

export function EmptyState({ title, body, actionLabel, forceState }: EmptyStateProps) {
  return (
    <MantineShell>
      <Stack
        className={styles.root}
        style={bridge()}
        align="center"
        gap="sm"
        data-component="EmptyState"
        data-variant="default"
        data-force-state={forceState}
      >
        <Title order={3} className={styles.title} {...part("title", "title")}>{title}</Title>
        <Text component="p" className={styles.body} {...part("body", "body")}>{body}</Text>
        <Button tone="primary" size="md" label={actionLabel} />
      </Stack>
    </MantineShell>
  );
}
