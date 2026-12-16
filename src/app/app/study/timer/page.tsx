"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useApp } from "@/components/context/NeptuneContext";
import Button from "@/components/primitives/Button";
import Divider from "@/components/primitives/Divider";
import Input from "@/components/primitives/Input";
import { ModalFooter } from "@/components/primitives/Modal";
import { SelectMultiple } from "@/components/primitives/Select";
import Subtext from "@/components/primitives/Subtext";
import { Task } from "@/db/types";
import { getDimmedColor } from "@/lib/colors";
import { sortTasks } from "@/lib/tasks";
import { epochToTemporal, relativeDate, TimeBlock } from "@/lib/time";
import { getPublicEnv } from "@/public-env";

function TaskDropdown({ task }: { task: Task }) {
	const { courses } = useApp();

	const course = task.courseId && courses.find(c => c.id === task.courseId);

	return <div className="flex flex-col gap text-left">
		<p>{task.title}</p>
		{task.dueDate && <Subtext>{relativeDate(epochToTemporal(task.dueDate))}</Subtext>}
		<div className="flex gap-1">
			{task.priority && <div className="text-xs bg-danger-secondary px-1 border border-danger w-fit">{"!".repeat(task.priority)}</div>}
			{course && <div className="text-xs px-1 border w-fit"
				style={{ backgroundColor: getDimmedColor(course.color), borderColor: course.color }}
			>
				{course.name}
			</div>}
		</div>
	</div>;
}

type Timer = {
	name: string,
	description: string,
	example: TimeBlock[],
	fields: Record<string, { title: string, defaultMins: number }>,
	blocks: (fields: Record<string, number>) => TimeBlock[]
};

const timerTypes: Timer[] = [
	{
		name: "Pomodoro",
		description: "A simple study timer with alternating long and short breaks. Most effective for shorter study sessions.",
		example: [{ type: "work", mins: 30 }, { type: "break", mins: 5 }, { type: "work", mins: 30 }, { type: "break", mins: 10 }],
		fields: { work: { title: "Work Time", defaultMins: 30 }, short: { title: "Short Break Time", defaultMins: 5 }, long: { title: "Long Break Time", defaultMins: 10 } },
		blocks: fields => [
			{ type: "work", mins: fields["work"] },
			{ type: "break", mins: fields["short"] },
			{ type: "work", mins: fields["work"] },
			{ type: "break", mins: fields["long"] }
		]
	},
	{
		name: "Decaying",
		description: "A timer for longer study sessions that starts with a longer work time and ends with a short work time.",
		example: [{ type: "work", mins: 50 }, { type:"break", mins: 10 }, { type: "work", mins: 40 }, { type:"break", mins: 10 }, { type: "work", mins: 30 }, { type:"break", mins: 10 }, { type: "work", mins: 20 }, { type:"break", mins: 10 }, { type: "work", mins: 10 }, { type:"break", mins: 10 }],
		fields: { startingWork: { title: "Starting Work Time", defaultMins: 50 }, break: { title: "Break Time", defaultMins: 10 } },
		blocks: fields => {
			const blocks: TimeBlock[] = [];
			let workTime = fields["startingWork"];
			while (workTime > 0) {
				blocks.push({ type: "work", mins: workTime });
				workTime -= 10;
				blocks.push({ type: "break", mins: fields["break"] });
			}
			return blocks;
		}
	}
];

export default function TimerPage() {
	const [timer, setTimer] = useState<Timer>();
	const [fields, setFields] = useState<Record<string, number>>({});

	const [focusTasks, setFocusTasks] = useState<string[]>([]);

	const { tasks } = useApp();

	function getUrl() {
		if (!timer)
			return "";
		const params = new URLSearchParams();
		params.set("tasks", focusTasks.join(","));
		params.set("blocks", JSON.stringify(timer.blocks(fields)));
		return `${getPublicEnv().AUTH_URL}/app/study/timer/start?${params.toString()}`;
	}

	return <main className="absolute-center rounded border border-bg-lighter bg-bg-light p-2 min-w-100 max-w-[95%]">
		<Link className="flex items-center gap-1 link" href="/app"><ArrowLeft size={18} /> Home</Link>
		<h2>Study Timers</h2>
		<Divider />

		{!timer && <div className="grid grid-cols-2 gap-2">
			{timerTypes.map(timer => <div
				key={timer.name}
				className="bg-bg-lighter p-2 rounded w-full cursor-pointer border border-bg-lightest hover:border-primary transition-colors"
				onClick={() => {
					setTimer(timer);
					setFields(Object.fromEntries(Object.entries(timer.fields).map(([name, { defaultMins }]) => [name, defaultMins])));
				}}
			>
				<h3>{timer.name}</h3>
				<Subtext>{timer.description}</Subtext>

				<Divider className="bg-bg-lightest" />

				<div className="flex flex-row gap-1">
					{timer.example.map((block, i) => <div
						key={i}
						title={block.type}
						className={`p-1 bg-bg-light rounded border text-xs w-full text-center ${block.type === "work" ? "border-primary" : "border-bg-lightest"}`}
					>
						{block.mins}
					</div>)}
				</div>
			</div>)}
		</div>}

		{timer && <>
			<p className="flex items-center gap-1 link cursor-pointer" onClick={() => setTimer(undefined)}><ArrowLeft size={18} /> Back</p>
			<h3>{timer.name}</h3>
			{Object.entries(timer.fields).map(([field, { title, defaultMins }]) =>
				<Input
					key={title}
					label={title + " (mins)"}
					value={fields[field]}
					placeholder={defaultMins.toString()}
					onChange={v => setFields({ ...fields, [field]: parseInt(v || "0") })}
					className="w-full!"
				/>
			)}
			<Divider />


			<div className="flex flex-row gap-1 overflow-x-scroll">
				{timer.blocks(fields).map((block, i) => <div
					key={i}
					title={block.type}
					className={`p-1 bg-bg-light rounded border text-xs w-full text-center ${block.type === "work" ? "border-primary" : "border-bg-lightest"}`}
				>
					{block.mins}
				</div>)}
			</div>
		</>}

		<Divider />

		<p>Tasks to focus on</p>
		<SelectMultiple
			options={sortTasks(tasks).reduce((prev, curr) => ({ ...prev, [curr.id]: <TaskDropdown task={curr} /> }), {})}
			values={focusTasks}
			onChange={setFocusTasks}
		/>

		<ModalFooter>
			<Link href={getUrl()}><Button className="flex items-center gap-1" disabled={!timer}>Start <ArrowRight size={18} /></Button></Link>
		</ModalFooter>
	</main>;
}
