// EmptyState row from Chakra UI (MIT): Chakra's EmptyState with our
// EmptyStateProps; its action is the Button row (Chakra's too when mounted).
import { EmptyState as ChakraEmptyState } from "@chakra-ui/react";
import { Button } from "../Button/function.tsx";
import { ChakraShell, part } from "../shared";
import styles from "./look.module.css";

export type EmptyStateProps = {
  title: string;
  body: string;
  actionLabel: string;
  forceState?: string;
};

export function EmptyState({ title, body, actionLabel, forceState }: EmptyStateProps) {
  return (
    <ChakraShell>
      <ChakraEmptyState.Root
        className={styles.root}
        data-component="EmptyState"
        data-variant="default"
        data-force-state={forceState}
      >
        <ChakraEmptyState.Content className={styles.content}>
          <ChakraEmptyState.Title className={styles.title} {...part("title", "title")}>{title}</ChakraEmptyState.Title>
          <ChakraEmptyState.Description className={styles.body} {...part("body", "body")}>{body}</ChakraEmptyState.Description>
          <Button tone="primary" size="md" label={actionLabel} />
        </ChakraEmptyState.Content>
      </ChakraEmptyState.Root>
    </ChakraShell>
  );
}
