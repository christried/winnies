<script setup lang="ts">
import type { FetchError } from "ofetch";
import { useForm } from "vee-validate";
import { z } from "zod";
import { insertChallengeSchema } from "~~/server/db/schema";
import { MAX_CHALLENGES_PER_WINNIE, MAX_TARGET, MIN_TARGET } from "#shared/constants";

const winnieStore = useWinnieStore();
const { currentWinnie, totalCount, pending } = storeToRefs(winnieStore);

const atCap = computed(() => totalCount.value >= MAX_CHALLENGES_PER_WINNIE);

// empty number input one hands back "" rather than undefined
const formSchema = insertChallengeSchema.extend({
  target: z.preprocess(
    value => value === ""
      ? undefined
      : value,
    insertChallengeSchema.shape.target,
  ),
});

const { handleSubmit, defineField, errors, setErrors, isSubmitting, resetForm } = useForm({
  validationSchema: zodSchema(formSchema),
});

// Blur and change only
const validateLazily = { validateOnModelUpdate: false };

const [game, gameAttrs] = defineField("game", validateLazily);
const [spec, specAttrs] = defineField("spec", validateLazily);
const [target, targetAttrs] = defineField("target", validateLazily);

// The preprocess above makes the field's input type `unknown`; the number input shows a number or nothing.
const targetValue = computed(() => target.value as number | undefined);

const counterChecked = ref(false);
/**
 * Handles clicking on the toggle button for adding a counter target to the new Challenge creation
 */
function onCounterToggle() {
  counterChecked.value = !counterChecked.value;
  target.value = undefined;
}

const gameInput = useTemplateRef("gameInput");
const onSubmit = handleSubmit(async (values) => {
  if (!currentWinnie.value)
    return;

  try {
    const createdChallenge = await $fetch(
      `/api/winnies/${currentWinnie.value.id}/challenges`,
      { method: "POST", body: values },
    );

    winnieStore.addChallenge(createdChallenge);

    resetForm();
    gameInput.value?.focus();
  }
  catch (error) {
    const fetchError = error as FetchError;

    if (fetchError.data?.data?.fieldErrors)
      setErrors(fetchError.data.data.fieldErrors);
    else
      toastApiError(error);
  }
});

const showSkeleton = useDelayed(pending);
</script>

<template>
  <div v-if="showSkeleton" class="h-24 w-full" />
  <div
    v-else
    tabindex="0"
  >
    <div v-if="totalCount > 0" class="text-center font-semibold">
      Create your next Challenge
    </div>
    <div v-else class="text-center text-2xl font-bold">
      Create your first Challenge
    </div>
    <div>
      <form
        class="flex flex-col items-center gap-2 md:flex-row md:items-start"
        @submit="onSubmit"
      >
        <UiTextInput
          ref="gameInput"
          v-model="game"
          v-bind="gameAttrs"
          class="w-full"
          label="Game"
          hide-label
          placeholder="Game"
          :disabled="atCap"
          :error="errors.game"
        />
        <UiTextInput
          v-model="spec"
          v-bind="specAttrs"
          class="w-full"
          label="Win Condition"
          hide-label
          placeholder="Win Condition"
          :disabled="atCap"
          :error="errors.spec"
        />
        <div class="flex items-center gap-2">
          <UiTextInput
            v-if="counterChecked"
            :model-value="targetValue"
            v-bind="targetAttrs"
            variant="number"
            :min="MIN_TARGET"
            :max="MAX_TARGET"
            label="Target"
            hide-label
            placeholder="Target"
            :disabled="atCap"
            :error="errors.target"
            @update:model-value="target = $event"
          />
          <div>
            <!-- The glyph stays tabler: countOn and countOff have no Material counterpart (#308), and R3 swaps the button for the switch. -->
            <UiIconButton
              type="button"
              label="Counter target"
              :pressed="counterChecked"
              :disabled="atCap || isSubmitting"
              @click="onCounterToggle"
            >
              <UiTablerIcon :name="counterChecked ? 'countOn' : 'countOff'" :size="28" />
            </UiIconButton>
          </div>

          <div>
            <UiIconButton
              type="submit"
              label="Add challenge"
              icon="add"
              variant="primary"
              :disabled="atCap || isSubmitting"
            />
          </div>
        </div>
      </form>
      <p v-if="atCap" class="mt-4 text-center">
        Limit reached ({{ MAX_CHALLENGES_PER_WINNIE }} challenges per Winnie)
      </p>
    </div>
  </div>
</template>
