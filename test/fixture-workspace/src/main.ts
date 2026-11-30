interface Task {
	id: number;
	title: string;
}

export function add(a: number, b: number): number {
	// sum
	return a + b;
}

const greeting = "hello world";
console.log(greeting, add(1, 2));
