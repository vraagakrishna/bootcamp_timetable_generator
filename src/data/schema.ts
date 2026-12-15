import { z } from "zod";
import { HOLIDAY_CATEGORIES, WEEKDAYS } from "../types";

const weekdaySchema = z.enum(WEEKDAYS);
const idSchema = z.string().min(1);
const nameSchema = z.string().trim().min(1);
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

const subTopicSchema = z.object({ id: idSchema, name: nameSchema });

const mainTopicSchema = z.object({
  id: idSchema,
  name: nameSchema,
  subTopics: z.array(subTopicSchema).min(1),
});

const unavailableRangeSchema = z
  .object({
    id: idSchema,
    startDate: dateSchema,
    endDate: dateSchema,
  })
  .refine((value) => value.startDate <= value.endDate, {
    message: "Unavailable range end date must be on or after its start date.",
  });

const instructorSchema = z
  .object({
    id: idSchema,
    name: nameSchema,
    startMonth: monthSchema,
    roles: z.object({ teaching: z.boolean(), help: z.boolean() }),
    teachingRateCents: z.number().int().nonnegative().nullable(),
    helpRateCents: z.number().int().nonnegative().nullable(),
    teachableSubTopicIds: z.array(idSchema),
    unavailableWeekdays: z.array(weekdaySchema),
    unavailableRanges: z.array(unavailableRangeSchema),
  })
  .refine((value) => value.roles.teaching || value.roles.help, {
    message: "An instructor must have at least one role.",
  })
  .refine(
    (value) => !value.roles.teaching || value.teachingRateCents !== null,
    {
      message: "Teaching rate is required for a teaching instructor.",
    },
  )
  .refine((value) => !value.roles.help || value.helpRateCents !== null, {
    message: "Help-session rate is required for a help-session instructor.",
  })
  .refine((value) => value.roles.teaching || value.teachingRateCents === null, {
    message:
      "Teaching rate must be empty when the Teaching role is not selected.",
  })
  .refine((value) => value.roles.help || value.helpRateCents === null, {
    message:
      "Help-session rate must be empty when the Help role is not selected.",
  })
  .refine(
    (value) => !value.roles.teaching || value.teachableSubTopicIds.length > 0,
    {
      message: "A teaching instructor needs at least one teachable sub topic.",
    },
  )
  .refine(
    (value) => value.roles.teaching || value.teachableSubTopicIds.length === 0,
    {
      message: "Teachable sub topics must be empty without the Teaching role.",
    },
  );

const groupSchema = z.object({
  id: idSchema,
  number: nameSchema,
  startMonth: monthSchema,
  preferredTeachingDays: z.array(weekdaySchema).min(1),
});

const holidaySchema = z
  .object({
    id: idSchema,
    name: nameSchema,
    category: z.enum(HOLIDAY_CATEGORIES),
    startDate: dateSchema,
    endDate: dateSchema,
    repeatsAnnually: z.boolean().optional().default(false),
    annualEasterOffsetDays: z.number().int().min(-30).max(30).optional(),
  })
  .refine((value) => value.startDate <= value.endDate, {
    message: "Holiday end date must be on or after its start date.",
  });

const monthGroupingSchema = z.object({
  id: idSchema,
  name: nameSchema,
  months: z.array(z.number().int().min(1).max(12)).min(2),
});

export const masterDataSchema = z
  .object({
    documentType: z.literal("master_data"),
    schemaVersion: z.literal(2),
    metadata: z.object({
      createdAt: z.string(),
      updatedAt: z.string(),
      source: z.string(),
    }),
    mainTopics: z.array(mainTopicSchema),
    instructors: z.array(instructorSchema),
    groups: z.array(groupSchema),
    holidays: z.array(holidaySchema),
    monthGroupings: z.array(monthGroupingSchema),
    settings: z.object({
      sessionStart: z.string().regex(/^\d{2}:\d{2}$/),
      sessionEnd: z.string().regex(/^\d{2}:\d{2}$/),
      weekendTimetablesEnabled: z.boolean().default(false),
      showInstructorPayInTimetable: z.boolean().default(false),
      minMainTopics: z.number().int().min(1),
      maxMainTopics: z.number().int().min(1),
      helpInstructorsByWeekday: z.object({
        Monday: z.number().int().min(0),
        Tuesday: z.number().int().min(0),
        Wednesday: z.number().int().min(0),
        Thursday: z.number().int().min(0),
        Friday: z.number().int().min(0),
        Saturday: z.number().int().min(0),
        Sunday: z.number().int().min(0),
      }),
      trackTimetableChanges: z.boolean(),
      currency: z.literal("ZAR"),
    }),
  })
  .superRefine((data, context) => {
    const checkUnique = (
      values: Array<{ name: string }>,
      path: Array<string | number>,
      label: string,
    ) => {
      const seen = new Set<string>();
      values.forEach((value, index) => {
        const normalized = value.name.trim().replace(/\s+/g, " ").toLowerCase();
        if (seen.has(normalized)) {
          context.addIssue({
            code: "custom",
            path: [...path, index, "name"],
            message: `${label} names must be unique.`,
          });
        }
        seen.add(normalized);
      });
    };

    checkUnique(data.mainTopics, ["mainTopics"], "Main topic");
    data.mainTopics.forEach((topic, topicIndex) =>
      checkUnique(
        topic.subTopics,
        ["mainTopics", topicIndex, "subTopics"],
        "Sub topic",
      ),
    );
    checkUnique(data.instructors, ["instructors"], "Instructor");
    checkUnique(data.holidays, ["holidays"], "Holiday");
    checkUnique(data.monthGroupings, ["monthGroupings"], "Month grouping");

    const seenGroupNumbers = new Set<string>();
    data.groups.forEach((group, index) => {
      const normalized = group.number.trim().replace(/\s+/g, " ").toLowerCase();
      if (seenGroupNumbers.has(normalized)) {
        context.addIssue({
          code: "custom",
          path: ["groups", index, "number"],
          message: "Group identifiers must be unique.",
        });
      }
      seenGroupNumbers.add(normalized);
    });

    const subTopicIds = new Set(
      data.mainTopics.flatMap((topic) =>
        topic.subTopics.map((subTopic) => subTopic.id),
      ),
    );
    data.instructors.forEach((instructor, instructorIndex) => {
      instructor.teachableSubTopicIds.forEach((subTopicId, subTopicIndex) => {
        if (!subTopicIds.has(subTopicId)) {
          context.addIssue({
            code: "custom",
            path: [
              "instructors",
              instructorIndex,
              "teachableSubTopicIds",
              subTopicIndex,
            ],
            message: "Instructor references a sub topic that does not exist.",
          });
        }
      });
    });

    const groupedMonths = new Map<number, number>();
    data.monthGroupings.forEach((grouping, groupingIndex) => {
      grouping.months.forEach((month) => {
        const existingIndex = groupedMonths.get(month);
        if (existingIndex !== undefined) {
          context.addIssue({
            code: "custom",
            path: ["monthGroupings", groupingIndex, "months"],
            message: `Month ${month} already belongs to another grouping.`,
          });
        } else {
          groupedMonths.set(month, groupingIndex);
        }
      });
    });

    if (data.settings.minMainTopics > data.settings.maxMainTopics) {
      context.addIssue({
        code: "custom",
        path: ["settings", "maxMainTopics"],
        message: "Maximum main topics must be at least the minimum.",
      });
    }
  });
