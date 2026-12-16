// EmptyState row, composed: Radix Themes has no empty-state component, so this
// one is built from Radix's Flex, Heading and Text and the Button row (Radix's
// too when the adapter mounts it), with our EmptyStateProps.
import { Flex, Heading, Text } from "@radix-ui/themes";
import { Button } from "../Button/function.tsx";
import { RadixShell, bridge, part } from "../shared";
import styles from "./look.module.css";

export type EmptyStateProps = {
  title: string;
  body: string;
  actionLabel: string;
  forceState?: string;
};

export function EmptyState({ title, body, actionLabel, forceState }: EmptyStateProps) {
  return (
    <RadixShell>
      <Flex
        className={styles.root}
        style={bridge()}
        direction="column"
        align="center"
        gap="2"
        data-component="EmptyState"
        data-variant="default"
        data-force-state={forceState}
      >
        <Heading as="h3" className={styles.title} {...part("title", "title")}>{title}</Heading>
        <Text as="p" className={styles.body} {...part("body", "body")}>{body}</Text>
        <Button tone="primary" size="md" label={actionLabel} />
      </Flex>
    </RadixShell>
  );
}
