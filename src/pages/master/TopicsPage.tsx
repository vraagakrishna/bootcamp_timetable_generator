import { useRef, useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { isTopicReferencedByActiveTimetables } from "../../data/storage";
import { createId, displayName, normalizeName } from "../../lib/utils";
import {
  Button,
  Card,
  EmptyState,
  Field,
  FieldError,
  Input,
  PageHeader,
} from "../../components/ui";
import type { MainTopic } from "../../types";
import {
  canReplaceForm,
  focusFirstInvalidField,
  useUnsavedChanges,
  type MasterPageProps,
} from "./shared";

interface SubTopicFormValue {
  id: string | null;
  name: string;
}

interface TopicErrors {
  topicName?: string;
  subTopics?: string[];
}

const emptySubTopic = (): SubTopicFormValue => ({ id: null, name: "" });

export function TopicsPage({
  data,
  updateData,
  notify,
  setUnsavedChanges,
}: MasterPageProps) {
  const [topicId, setTopicId] = useState<string | null>(null);
  const [topicName, setTopicName] = useState("");
  const [subTopics, setSubTopics] = useState<SubTopicFormValue[]>([
    emptySubTopic(),
  ]);
  const [baseline, setBaseline] = useState(() =>
    JSON.stringify({
      topicId: null,
      topicName: "",
      subTopics: [emptySubTopic()],
    }),
  );
  const [errors, setErrors] = useState<TopicErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  const formHasUnsavedChanges =
    JSON.stringify({ topicId, topicName, subTopics }) !== baseline;
  useUnsavedChanges(formHasUnsavedChanges, setUnsavedChanges);

  const resetForm = () => {
    const emptySubTopics = [emptySubTopic()];
    setTopicId(null);
    setTopicName("");
    setSubTopics(emptySubTopics);
    setBaseline(
      JSON.stringify({
        topicId: null,
        topicName: "",
        subTopics: emptySubTopics,
      }),
    );
    setErrors({});
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: TopicErrors = {};
    const normalizedTopicName = normalizeName(topicName);
    if (!normalizedTopicName) {
      nextErrors.topicName = "Enter a main topic name.";
    } else if (
      data.mainTopics.some(
        (topic) =>
          topic.id !== topicId &&
          normalizeName(topic.name) === normalizedTopicName,
      )
    ) {
      nextErrors.topicName = "A main topic with this name already exists.";
    }

    const subTopicErrors: string[] = [];
    if (
      subTopics.length === 0 ||
      subTopics.some((item) => !normalizeName(item.name))
    ) {
      subTopicErrors.push("Enter a name for every sub topic.");
    }

    const normalizedSubTopicNames = subTopics.map((item) =>
      normalizeName(item.name),
    );
    if (
      new Set(normalizedSubTopicNames).size !== normalizedSubTopicNames.length
    ) {
      subTopicErrors.push("Sub topic names must be unique.");
    }

    const currentTopicSubTopicIds = new Set(
      data.mainTopics
        .find((topic) => topic.id === topicId)
        ?.subTopics.map((subTopic) => subTopic.id) ?? [],
    );
    const existingSubTopicsOutsideForm = data.mainTopics
      .flatMap((topic) => topic.subTopics)
      .filter((subTopic) => !currentTopicSubTopicIds.has(subTopic.id));

    if (
      normalizedSubTopicNames.some((name) =>
        existingSubTopicsOutsideForm.some(
          (subTopic) => normalizeName(subTopic.name) === name,
        ),
      )
    ) {
      subTopicErrors.push("A sub topic with this name already exists.");
    }

    const removedSubTopicIds = [...currentTopicSubTopicIds].filter(
      (id) => !subTopics.some((subTopic) => subTopic.id === id),
    );
    const removedSubTopicIsReferenced = removedSubTopicIds.some(
      (id) =>
        data.instructors.some((instructor) =>
          instructor.teachableSubTopicIds.includes(id),
        ) || isTopicReferencedByActiveTimetables(id),
    );
    if (removedSubTopicIsReferenced) {
      subTopicErrors.push(
        "A removed sub topic is referenced and must remain on this topic.",
      );
    }
    if (subTopicErrors.length > 0) nextErrors.subTopics = subTopicErrors;
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstInvalidField(formRef);
      return;
    }

    const topic: MainTopic = {
      id: topicId ?? createId("topic"),
      name: displayName(topicName),
      subTopics: subTopics.map((subTopic) => ({
        id: subTopic.id ?? createId("subtopic"),
        name: displayName(subTopic.name),
      })),
    };

    updateData((draft) => {
      const index = draft.mainTopics.findIndex((item) => item.id === topic.id);
      if (index >= 0) draft.mainTopics[index] = topic;
      else draft.mainTopics.push(topic);
    });
    notify(
      topicId ? "Topic and sub topics updated." : "Topic and sub topics added.",
    );
    resetForm();
  };

  const edit = (topic: MainTopic) => {
    if (!canReplaceForm(formHasUnsavedChanges)) return;
    const editableSubTopics = topic.subTopics.map((subTopic) => ({
      id: subTopic.id,
      name: subTopic.name,
    }));
    setTopicId(topic.id);
    setTopicName(topic.name);
    setSubTopics(editableSubTopics);
    setBaseline(
      JSON.stringify({
        topicId: topic.id,
        topicName: topic.name,
        subTopics: editableSubTopics,
      }),
    );
    setErrors({});
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const removeSubTopicField = (index: number) => {
    if (subTopics.length === 1) {
      setErrors({
        ...errors,
        subTopics: ["A main topic must have at least one sub topic."],
      });
      focusFirstInvalidField(formRef);
      return;
    }
    const subTopic = subTopics[index];
    if (
      subTopic.id &&
      (data.instructors.some((instructor) =>
        instructor.teachableSubTopicIds.includes(subTopic.id!),
      ) ||
        isTopicReferencedByActiveTimetables(subTopic.id))
    ) {
      setErrors({
        ...errors,
        subTopics: ["This sub topic is referenced and cannot be removed."],
      });
      focusFirstInvalidField(formRef);
      return;
    }
    setSubTopics(subTopics.filter((_, itemIndex) => itemIndex !== index));
    setErrors(({ subTopics: _subTopics, ...currentErrors }) => currentErrors);
  };

  const addSubTopicField = () => {
    setSubTopics([...subTopics, emptySubTopic()]);
    window.requestAnimationFrame(() => {
      const inputs = formRef.current?.querySelectorAll<HTMLInputElement>(
        "input[data-sub-topic-input]",
      );
      inputs?.[inputs.length - 1]?.focus();
    });
  };

  const deleteTopic = (id: string) => {
    const topic = data.mainTopics.find((item) => item.id === id);
    if (!topic) return;
    const subTopicIds = topic.subTopics.map((subTopic) => subTopic.id);
    const isUsed = data.instructors.some((instructor) =>
      instructor.teachableSubTopicIds.some((subTopicId) =>
        subTopicIds.includes(subTopicId),
      ),
    );
    if (
      isUsed ||
      isTopicReferencedByActiveTimetables(id) ||
      subTopicIds.some(isTopicReferencedByActiveTimetables)
    ) {
      return notify(
        "This main topic is referenced and cannot be deleted.",
        "error",
      );
    }
    if (
      !window.confirm(
        `Delete ${topic.name} and all of its sub topics permanently?`,
      )
    ) {
      return;
    }
    updateData((draft) => {
      draft.mainTopics = draft.mainTopics.filter((item) => item.id !== id);
    });
    notify("Main topic deleted.");
  };

  return (
    <>
      <PageHeader
        title="Topics"
        description="Add one main topic and all of its sub topics together. Sub topic names must be unique across the complete master list."
      />

      <div className="grid gap-6 xl:grid-cols-[430px_1fr]">
        <Card className="h-fit p-5 xl:sticky xl:top-6">
          <h2 className="text-lg font-semibold">
            {topicId ? "Edit topic" : "Add topic"}
          </h2>
          <p className="mt-1 text-sm leading-6 text-ink-600">
            One form saves the main topic and every sub topic listed below.
          </p>
          <form
            ref={formRef}
            onSubmit={submit}
            className="mt-5 scroll-mt-24 space-y-5"
          >
            <Field label="Main topic name" error={errors.topicName}>
              <Input
                aria-invalid={Boolean(errors.topicName)}
                value={topicName}
                onChange={(event) => setTopicName(event.target.value)}
                placeholder="e.g. Development"
              />
            </Field>

            <fieldset
              tabIndex={errors.subTopics ? -1 : undefined}
              aria-invalid={Boolean(errors.subTopics)}
            >
              <div className="mb-2 flex items-center justify-between gap-3">
                <legend className="text-sm font-semibold text-ink-800">
                  Sub topics
                </legend>
                <Button
                  variant="ghost"
                  className="min-h-9 px-2.5"
                  onClick={addSubTopicField}
                >
                  <Plus size={16} /> Add another
                </Button>
              </div>
              <div className="space-y-2">
                {subTopics.map((subTopic, index) => (
                  <div
                    key={subTopic.id ?? `new-${index}`}
                    className="flex gap-2"
                  >
                    <Input
                      data-sub-topic-input
                      aria-label={`Sub topic ${index + 1}`}
                      value={subTopic.name}
                      onChange={(event) =>
                        setSubTopics(
                          subTopics.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, name: event.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder={`Sub topic ${index + 1}`}
                    />
                    <Button
                      variant="ghost"
                      aria-label={`Remove sub topic ${index + 1}`}
                      onClick={() => removeSubTopicField(index)}
                    >
                      <Trash2 size={17} />
                    </Button>
                  </div>
                ))}
              </div>
              <FieldError messages={errors.subTopics ?? []} />
            </fieldset>

            <div className="flex gap-2">
              <Button type="submit" className="flex-1">
                {topicId ? "Save topic" : "Add topic and sub topics"}
              </Button>
              {topicId && (
                <Button variant="secondary" onClick={resetForm}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </Card>

        <div className="space-y-4">
          {data.mainTopics.length === 0 ? (
            <EmptyState title="No topics yet">
              Add your first main topic and its sub topics together.
            </EmptyState>
          ) : (
            data.mainTopics.map((topic) => (
              <Card key={topic.id} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-950/10 px-5 py-4">
                  <div>
                    <h2 className="text-lg font-semibold">{topic.name}</h2>
                    <p className="text-sm text-ink-600">
                      {topic.subTopics.length} sub topic
                      {topic.subTopics.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      aria-label={`Edit ${topic.name}`}
                      onClick={() => edit(topic)}
                    >
                      <Pencil size={17} /> Edit
                    </Button>
                    <Button
                      variant="ghost"
                      aria-label={`Delete ${topic.name}`}
                      onClick={() => deleteTopic(topic.id)}
                    >
                      <Trash2 size={17} />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 px-5 py-4">
                  {topic.subTopics.map((subTopic) => (
                    <span
                      key={subTopic.id}
                      className="rounded-full bg-leaf-100 px-3 py-1.5 text-sm font-medium text-leaf-700"
                    >
                      {topic.name}: {subTopic.name}
                    </span>
                  ))}
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </>
  );
}
