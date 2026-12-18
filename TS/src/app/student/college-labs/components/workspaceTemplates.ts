import type { ProjectFile } from './workspaceShared'
import { emptyCircuit, type Circuit, type Kit } from '@/app/student/mini-projects-ece/components/circuit/model'
import { netlistText } from '@/app/student/mini-projects-ece/components/circuit/netlist'

/* Runtimes the mini-project workspace offers, and a small multi-file starter project for each of the
   common ones. Console runtimes run on Judge0 (server: utils/judge0Project.js); "web" is
   HTML/CSS/JS shown live in the Preview panel and never leaves the browser. */

export type WsRuntime = 'java' | 'python' | 'c' | 'cpp' | 'javascript' | 'web' | 'react' | 'angular' | 'reactnative' | 'go' | 'rust' | 'typescript' | 'php' | 'ruby' | 'sqlite' | 'circuit' | 'logic'

export const WS_RUNTIMES: { id: WsRuntime; label: string; command: (entry: string, mainClass: string) => string }[] = [
  { id: 'java', label: 'Java', command: (_e, main) => `javac -d build $(find . -name "*.java") && java -cp build ${main}` },
  { id: 'python', label: 'Python 3', command: e => `python3 ${e}` },
  { id: 'c', label: 'C', command: () => 'gcc $(find . -name "*.c") -o app && ./app' },
  { id: 'cpp', label: 'C++', command: () => 'g++ $(find . -name "*.cpp") -o app && ./app' },
  { id: 'javascript', label: 'Node.js', command: e => `node ${e}` },
  { id: 'web', label: 'Web (HTML/CSS/JS)', command: () => 'live preview' },
  { id: 'react', label: 'React (JSX)', command: () => 'live preview' },
  { id: 'angular', label: 'Angular (TS)', command: () => 'live preview' },
  { id: 'reactnative', label: 'Android (React Native)', command: () => 'live preview' },
  { id: 'go', label: 'Go', command: () => 'go run *.go' },
  { id: 'rust', label: 'Rust', command: e => `rustc ${e} -o app && ./app` },
  { id: 'typescript', label: 'TypeScript', command: e => `tsc ${e} && node ${e.replace(/\.ts$/, '.js')}` },
  { id: 'php', label: 'PHP', command: e => `php ${e}` },
  { id: 'ruby', label: 'Ruby', command: e => `ruby ${e}` },
  { id: 'sqlite', label: 'SQL (SQLite)', command: () => 'sqlite3 *.sql   (every .sql file, in name order)' },
  { id: 'circuit', label: 'ECE Circuit Lab', command: () => 'circuit simulator (in the browser)' },
  { id: 'logic', label: 'Digital Logic (VLSI)', command: () => 'logic simulator (in the browser)' },
]
/** ECE projects designed in the circuit / logic simulator instead of written as code. */
export const isCircuitRuntime = (id: string | null | undefined) => id === 'circuit' || id === 'logic'
/** Runtimes that run in the Preview iframe instead of on Judge0. */
export const isBrowserRuntime = (id: string) => id === 'web' || id === 'react' || id === 'angular' || id === 'reactnative'
export const runtimeLabel = (id: string) => WS_RUNTIMES.find(r => r.id === id)?.label || id

/** The fully qualified Java class to run (package + file name). */
export const javaMainClass = (entry: string, content = '') => {
  const simple = entry.split('/').pop()?.replace(/\.java$/i, '') || 'Main'
  const pkg = content.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').match(/^\s*package\s+([\w.]+)\s*;/m)
  return pkg ? `${pkg[1]}.${simple}` : simple
}

export type WsTemplate = {
  id: string; label: string; runtime: WsRuntime; entry: string; stdin: string
  blurb: string; files: (title: string) => ProjectFile[]
}

/** The project title made safe to paste into a comment or a string literal in any language. */
const codeTitle = (title: string) => title.replace(/[^\w .,:()&+-]/g, '').replace(/\s+/g, ' ').trim() || 'Mini Project'

const readme = (title: string, how: string) =>
  `# ${title}\n\n## About\nDescribe what your project does and who uses it.\n\n## Modules\n- \n\n## How to run\n${how}\n\n## Team / Author\n- \n`

export const WS_TEMPLATES: WsTemplate[] = [
  {
    id: 'java', label: 'Java', runtime: 'java', entry: 'src/com/project/Main.java', stdin: '1\nFirst record\n1\nSecond record\n2\n0\n',
    blurb: 'Console app with model + service packages',
    files: title => [
      { path: 'src/com/project/Main.java', content: `package com.project;

import com.project.model.Record;
import com.project.service.RecordService;
import java.util.Scanner;

/**
 * ${title}
 * Entry point: reads menu choices from standard input.
 */
public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        RecordService service = new RecordService();
        System.out.println("=== ${title.replace(/"/g, "'")} ===");

        while (true) {
            System.out.println("1. Add  2. List  0. Exit");
            if (!in.hasNextLine()) break;
            String choice = in.nextLine().trim();
            if (choice.equals("1")) {
                String name = in.hasNextLine() ? in.nextLine().trim() : "";
                Record r = service.add(name);
                System.out.println("Added #" + r.getId() + " " + r.getName());
            } else if (choice.equals("2")) {
                for (Record r : service.findAll()) System.out.println(r);
            } else if (choice.equals("0")) {
                System.out.println("Goodbye!");
                break;
            } else {
                System.out.println("Unknown option: " + choice);
            }
        }
    }
}
` },
      { path: 'src/com/project/model/Record.java', content: `package com.project.model;

public class Record {
    private final int id;
    private final String name;

    public Record(int id, String name) {
        this.id = id;
        this.name = name;
    }

    public int getId() { return id; }
    public String getName() { return name; }

    @Override
    public String toString() {
        return "#" + id + " " + name;
    }
}
` },
      { path: 'src/com/project/service/RecordService.java', content: `package com.project.service;

import com.project.model.Record;
import java.util.ArrayList;
import java.util.List;

public class RecordService {
    private final List<Record> records = new ArrayList<>();
    private int nextId = 1;

    public Record add(String name) {
        Record r = new Record(nextId++, name);
        records.add(r);
        return r;
    }

    public List<Record> findAll() {
        return records;
    }
}
` },
      { path: 'README.md', content: readme(title, 'Run Project compiles every .java file and runs `com.project.Main`. Type menu choices in Program Input.') },
    ],
  },
  {
    id: 'python', label: 'Python', runtime: 'python', entry: 'main.py', stdin: '1\nFirst record\n2\n0\n',
    blurb: 'Menu-driven app with modules',
    files: title => [
      { path: 'main.py', content: `"""${title}"""
from services.record_service import RecordService


def main():
    service = RecordService()
    print("=== ${title.replace(/"/g, "'")} ===")
    while True:
        print("1. Add  2. List  0. Exit")
        try:
            choice = input().strip()
        except EOFError:
            break
        if choice == "1":
            record = service.add(input().strip())
            print(f"Added #{record.id} {record.name}")
        elif choice == "2":
            for record in service.find_all():
                print(record)
        elif choice == "0":
            print("Goodbye!")
            break
        else:
            print("Unknown option:", choice)


if __name__ == "__main__":
    main()
` },
      { path: 'services/__init__.py', content: '' },
      { path: 'services/record_service.py', content: `from models.record import Record


class RecordService:
    def __init__(self):
        self._records = []
        self._next_id = 1

    def add(self, name):
        record = Record(self._next_id, name)
        self._next_id += 1
        self._records.append(record)
        return record

    def find_all(self):
        return list(self._records)
` },
      { path: 'models/__init__.py', content: '' },
      { path: 'models/record.py', content: `class Record:
    def __init__(self, record_id, name):
        self.id = record_id
        self.name = name

    def __str__(self):
        return f"#{self.id} {self.name}"
` },
      { path: 'README.md', content: readme(title, 'Run Project runs `python3 main.py`. Type menu choices in Program Input.') },
    ],
  },
  {
    id: 'c', label: 'C', runtime: 'c', entry: 'main.c', stdin: '1\nFirst\n2\n0\n',
    blurb: 'Header + source files, compiled with gcc',
    files: title => [
      { path: 'main.c', content: `#include <stdio.h>
#include "record.h"

/* ${title} */
int main(void) {
    int choice;
    char name[64];
    printf("=== ${title.replace(/"/g, "'")} ===\\n");
    while (printf("1. Add  2. List  0. Exit\\n"), scanf("%d", &choice) == 1) {
        if (choice == 1 && scanf("%63s", name) == 1) {
            printf("Added #%d %s\\n", record_add(name), name);
        } else if (choice == 2) {
            record_print_all();
        } else if (choice == 0) {
            printf("Goodbye!\\n");
            break;
        }
    }
    return 0;
}
` },
      { path: 'record.h', content: `#ifndef RECORD_H
#define RECORD_H

int record_add(const char *name);
void record_print_all(void);

#endif
` },
      { path: 'record.c', content: `#include <stdio.h>
#include <string.h>
#include "record.h"

#define MAX_RECORDS 100

static char names[MAX_RECORDS][64];
static int count = 0;

int record_add(const char *name) {
    if (count >= MAX_RECORDS) return -1;
    strncpy(names[count], name, 63);
    return ++count;
}

void record_print_all(void) {
    for (int i = 0; i < count; i++) printf("#%d %s\\n", i + 1, names[i]);
}
` },
      { path: 'README.md', content: readme(title, 'Run Project compiles every .c file with gcc and runs the program.') },
    ],
  },
  {
    id: 'cpp', label: 'C++', runtime: 'cpp', entry: 'main.cpp', stdin: '1\nFirst\n2\n0\n',
    blurb: 'Classes split into .h / .cpp',
    files: title => [
      { path: 'main.cpp', content: `#include <iostream>
#include "RecordService.h"

// ${title}
int main() {
    RecordService service;
    int choice;
    std::cout << "=== ${title.replace(/"/g, "'")} ===\\n";
    while (std::cout << "1. Add  2. List  0. Exit\\n", std::cin >> choice) {
        if (choice == 1) {
            std::string name;
            std::cin >> name;
            std::cout << "Added #" << service.add(name) << " " << name << "\\n";
        } else if (choice == 2) {
            service.printAll();
        } else if (choice == 0) {
            std::cout << "Goodbye!\\n";
            break;
        }
    }
    return 0;
}
` },
      { path: 'RecordService.h', content: `#pragma once
#include <string>
#include <vector>

class RecordService {
public:
    int add(const std::string &name);
    void printAll() const;
private:
    std::vector<std::string> names;
};
` },
      { path: 'RecordService.cpp', content: `#include <iostream>
#include "RecordService.h"

int RecordService::add(const std::string &name) {
    names.push_back(name);
    return static_cast<int>(names.size());
}

void RecordService::printAll() const {
    for (size_t i = 0; i < names.size(); ++i) std::cout << "#" << i + 1 << " " << names[i] << "\\n";
}
` },
      { path: 'README.md', content: readme(title, 'Run Project compiles every .cpp file with g++ and runs the program.') },
    ],
  },
  {
    id: 'javascript', label: 'Node.js', runtime: 'javascript', entry: 'src/index.js', stdin: 'add First record\nadd Second record\nlist\n',
    blurb: 'CommonJS modules, reads commands from input',
    files: title => [
      { path: 'src/index.js', content: `// ${title}
const { RecordService } = require('./services/recordService');

const service = new RecordService();
const lines = require('fs').readFileSync(0, 'utf8').split('\\n').map(l => l.trim()).filter(Boolean);

console.log('=== ${title.replace(/'/g, '')} ===');
for (const line of lines) {
  const [command, ...rest] = line.split(' ');
  if (command === 'add') {
    const record = service.add(rest.join(' '));
    console.log(\`Added #\${record.id} \${record.name}\`);
  } else if (command === 'list') {
    service.findAll().forEach(r => console.log(\`#\${r.id} \${r.name}\`));
  } else {
    console.log('Unknown command:', command);
  }
}
` },
      { path: 'src/services/recordService.js', content: `class RecordService {
  constructor() {
    this.records = [];
    this.nextId = 1;
  }

  add(name) {
    const record = { id: this.nextId++, name };
    this.records.push(record);
    return record;
  }

  findAll() {
    return this.records;
  }
}

module.exports = { RecordService };
` },
      { path: 'package.json', content: '{\n  "name": "mini-project",\n  "version": "1.0.0",\n  "main": "src/index.js"\n}\n' },
      { path: 'README.md', content: readme(title, 'Run Project runs `node src/index.js`. No npm packages are available in the sandbox; use Node built-ins.') },
    ],
  },
  {
    id: 'typescript', label: 'TypeScript', runtime: 'typescript', entry: 'src/index.ts', stdin: 'add First record\nadd Second record\nlist\n',
    blurb: 'Typed classes and modules, compiled with tsc',
    files: title => [
      { path: 'src/index.ts', content: `// ${codeTitle(title)}
import { RecordService } from './services/RecordService';

declare function require(name: string): any;

const service = new RecordService();
const lines: string[] = require('fs').readFileSync(0, 'utf8')
  .split('\\n')
  .map((l: string) => l.trim())
  .filter((l: string) => l.length > 0);

console.log('=== ${codeTitle(title)} ===');
for (const line of lines) {
  const parts = line.split(' ');
  const command = parts[0];
  const rest = parts.slice(1).join(' ');
  if (command === 'add') {
    const record = service.add(rest);
    console.log('Added #' + record.id + ' ' + record.name);
  } else if (command === 'list') {
    service.findAll().forEach(r => console.log(r.toString()));
  } else {
    console.log('Unknown command: ' + command);
  }
}
` },
      { path: 'src/services/RecordService.ts', content: `import { RecordItem } from '../models/RecordItem';

export class RecordService {
  private records: RecordItem[] = [];
  private nextId = 1;

  add(name: string): RecordItem {
    const record = new RecordItem(this.nextId++, name);
    this.records.push(record);
    return record;
  }

  findAll(): RecordItem[] {
    return this.records.slice();
  }
}
` },
      { path: 'src/models/RecordItem.ts', content: `export class RecordItem {
  constructor(public readonly id: number, public readonly name: string) {}

  toString(): string {
    return '#' + this.id + ' ' + this.name;
  }
}
` },
      { path: 'tsconfig.json', content: '{\n  "compilerOptions": {\n    "target": "es5",\n    "module": "commonjs",\n    "strict": true\n  },\n  "include": ["src"]\n}\n' },
      { path: 'README.md', content: readme(title, 'Run Project compiles with `tsc src/index.ts` and runs the output with Node. No npm packages are available in the sandbox; use Node built-ins through `require`.') },
    ],
  },
  {
    id: 'go', label: 'Go', runtime: 'go', entry: 'main.go', stdin: 'add First record\nadd Second record\nlist\n',
    blurb: 'Structs and methods in package main',
    files: title => [
      { path: 'main.go', content: `// ${codeTitle(title)}
package main

import (
	"bufio"
	"fmt"
	"os"
	"strings"
)

func main() {
	service := NewRecordService()
	fmt.Println("=== ${codeTitle(title)} ===")

	scanner := bufio.NewScanner(os.Stdin)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" {
			continue
		}
		parts := strings.SplitN(line, " ", 2)
		switch parts[0] {
		case "add":
			name := ""
			if len(parts) > 1 {
				name = parts[1]
			}
			record := service.Add(name)
			fmt.Printf("Added #%d %s\\n", record.ID, record.Name)
		case "list":
			for _, record := range service.FindAll() {
				fmt.Println(record)
			}
		default:
			fmt.Println("Unknown command:", parts[0])
		}
	}
}
` },
      { path: 'record.go', content: `package main

import "fmt"

// Record is one item stored by the app.
type Record struct {
	ID   int
	Name string
}

func (r Record) String() string {
	return fmt.Sprintf("#%d %s", r.ID, r.Name)
}
` },
      { path: 'record_service.go', content: `package main

// RecordService keeps records in memory.
type RecordService struct {
	records []Record
	nextID  int
}

// NewRecordService creates an empty service.
func NewRecordService() *RecordService {
	return &RecordService{nextID: 1}
}

// Add stores a new record and returns it.
func (s *RecordService) Add(name string) Record {
	record := Record{ID: s.nextID, Name: name}
	s.nextID++
	s.records = append(s.records, record)
	return record
}

// FindAll returns every record.
func (s *RecordService) FindAll() []Record {
	return s.records
}
` },
      { path: 'README.md', content: readme(title, 'Run Project runs `go run *.go`. Keep every .go file in the top folder, in `package main`. Only the standard library is available.') },
    ],
  },
  {
    id: 'rust', label: 'Rust', runtime: 'rust', entry: 'src/main.rs', stdin: 'add First record\nadd Second record\nlist\n',
    blurb: 'Modules, structs and traits, compiled with rustc',
    files: title => [
      { path: 'src/main.rs', content: `// ${codeTitle(title)}
mod record;
mod record_service;

use record_service::RecordService;
use std::io::{self, BufRead};

fn main() {
    let mut service = RecordService::new();
    println!("=== ${codeTitle(title)} ===");

    let stdin = io::stdin();
    for line in stdin.lock().lines() {
        let line = match line {
            Ok(text) => text,
            Err(_) => break,
        };
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let mut parts = line.splitn(2, ' ');
        let command = parts.next().unwrap_or("");
        let rest = parts.next().unwrap_or("").to_string();
        match command {
            "add" => {
                let record = service.add(rest);
                println!("Added #{} {}", record.id, record.name);
            }
            "list" => {
                for record in service.find_all() {
                    println!("{}", record);
                }
            }
            _ => println!("Unknown command: {}", command),
        }
    }
}
` },
      { path: 'src/record.rs', content: `use std::fmt;

pub struct Record {
    pub id: u32,
    pub name: String,
}

impl fmt::Display for Record {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "#{} {}", self.id, self.name)
    }
}
` },
      { path: 'src/record_service.rs', content: `use super::record::Record;

pub struct RecordService {
    records: Vec<Record>,
    next_id: u32,
}

impl RecordService {
    pub fn new() -> RecordService {
        RecordService { records: Vec::new(), next_id: 1 }
    }

    pub fn add(&mut self, name: String) -> &Record {
        let record = Record { id: self.next_id, name: name };
        self.next_id += 1;
        self.records.push(record);
        self.records.last().unwrap()
    }

    pub fn find_all(&self) -> &[Record] {
        &self.records
    }
}
` },
      { path: 'Cargo.toml', content: '[package]\nname = "mini-project"\nversion = "0.1.0"\nedition = "2018"\n\n[dependencies]\n' },
      { path: 'README.md', content: readme(title, 'Run Project compiles `src/main.rs` with rustc (modules in src/ are found from `mod` lines) and runs it. Crates from crates.io are not available in the sandbox; Cargo.toml is there for building on your own machine with `cargo run`.') },
    ],
  },
  {
    id: 'php', label: 'PHP', runtime: 'php', entry: 'main.php', stdin: 'add First record\nadd Second record\nlist\n',
    blurb: 'Classes in src/, loaded with require_once',
    files: title => [
      { path: 'main.php', content: `<?php
// ${codeTitle(title)}
require_once __DIR__ . '/src/Record.php';
require_once __DIR__ . '/src/RecordService.php';

$service = new RecordService();
echo "=== ${codeTitle(title)} ===\\n";

while (($line = fgets(STDIN)) !== false) {
    $line = trim($line);
    if ($line === '') {
        continue;
    }
    $parts = explode(' ', $line, 2);
    $command = $parts[0];
    $rest = $parts[1] ?? '';
    switch ($command) {
        case 'add':
            $record = $service->add($rest);
            echo "Added #{$record->id} {$record->name}\\n";
            break;
        case 'list':
            foreach ($service->findAll() as $record) {
                echo $record, "\\n";
            }
            break;
        default:
            echo "Unknown command: $command\\n";
    }
}
` },
      { path: 'src/Record.php', content: `<?php

class Record
{
    public int $id;
    public string $name;

    public function __construct(int $id, string $name)
    {
        $this->id = $id;
        $this->name = $name;
    }

    public function __toString(): string
    {
        return "#{$this->id} {$this->name}";
    }
}
` },
      { path: 'src/RecordService.php', content: `<?php

class RecordService
{
    /** @var Record[] */
    private array $records = [];
    private int $nextId = 1;

    public function add(string $name): Record
    {
        $record = new Record($this->nextId++, $name);
        $this->records[] = $record;
        return $record;
    }

    /** @return Record[] */
    public function findAll(): array
    {
        return $this->records;
    }
}
` },
      { path: 'README.md', content: readme(title, 'Run Project runs `php main.php` (PHP 7.4, command line). Read input with `fgets(STDIN)`. There is no web server or database in the sandbox.') },
    ],
  },
  {
    id: 'ruby', label: 'Ruby', runtime: 'ruby', entry: 'main.rb', stdin: 'add First record\nadd Second record\nlist\n',
    blurb: 'Classes in lib/, loaded with require_relative',
    files: title => [
      { path: 'main.rb', content: `# ${codeTitle(title)}
require_relative 'lib/record'
require_relative 'lib/record_service'

service = RecordService.new
puts '=== ${codeTitle(title)} ==='

STDIN.each_line do |raw|
  line = raw.strip
  next if line.empty?

  command, rest = line.split(' ', 2)
  case command
  when 'add'
    record = service.add(rest.to_s)
    puts "Added ##{record.id} #{record.name}"
  when 'list'
    service.find_all.each { |record| puts record }
  else
    puts "Unknown command: #{command}"
  end
end
` },
      { path: 'lib/record.rb', content: `class Record
  attr_reader :id, :name

  def initialize(id, name)
    @id = id
    @name = name
  end

  def to_s
    "##{@id} #{@name}"
  end
end
` },
      { path: 'lib/record_service.rb', content: `class RecordService
  def initialize
    @records = []
    @next_id = 1
  end

  def add(name)
    record = Record.new(@next_id, name)
    @next_id += 1
    @records << record
    record
  end

  def find_all
    @records.dup
  end
end
` },
      { path: 'README.md', content: readme(title, 'Run Project runs `ruby main.rb` (Ruby 2.7). Only the standard library is available in the sandbox.') },
    ],
  },
  {
    id: 'sqlite', label: 'SQL', runtime: 'sqlite', entry: '01_schema.sql', stdin: '',
    blurb: 'Tables, data and queries in .sql files (SQLite)',
    files: title => [
      { path: '01_schema.sql', content: `-- ${codeTitle(title)}
-- 1) Tables. Files run in name order (01, 02, 03 ...) on a fresh database every Run.

DROP TABLE IF EXISTS students;

CREATE TABLE students (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  roll_no     TEXT    NOT NULL UNIQUE,
  name        TEXT    NOT NULL,
  department  TEXT    NOT NULL,
  year        INTEGER NOT NULL CHECK (year BETWEEN 1 AND 4),
  marks       INTEGER NOT NULL CHECK (marks BETWEEN 0 AND 100)
);

CREATE INDEX idx_students_marks ON students (marks);
` },
      { path: '02_data.sql', content: `-- 2) Data. Add your own rows here.

INSERT INTO students (roll_no, name, department, year, marks) VALUES
  ('CS001', 'Aarav Sharma',  'CSE',  3, 92),
  ('CS002', 'Diya Patel',    'CSE',  3, 88),
  ('EC001', 'Rohan Iyer',    'ECE',  2, 79),
  ('ME001', 'Sneha Reddy',   'MECH', 4, 95),
  ('CV001', 'Kabir Singh',   'CIVIL', 1, 67);

-- 150 sample students, generated so the queries have enough rows to work with.
-- Delete this block once you have added your own data.
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 150)
INSERT INTO students (roll_no, name, department, year, marks)
SELECT printf('GEN%03d', i),
       'Student ' || i,
       CASE i % 4 WHEN 0 THEN 'CSE' WHEN 1 THEN 'ECE' WHEN 2 THEN 'MECH' ELSE 'CIVIL' END,
       1 + i % 4,
       (i * 37) % 101
FROM n;
` },
      { path: '03_queries.sql', content: `-- 3) Queries. Every SELECT is shown as a table in the Output.

-- Top 100 students by marks
SELECT RANK() OVER (ORDER BY marks DESC) AS position,
       roll_no, name, department, year, marks
FROM students
ORDER BY marks DESC, roll_no
LIMIT 100;

-- Students and average marks per department
SELECT department,
       COUNT(*)              AS students,
       ROUND(AVG(marks), 1)  AS avg_marks,
       MAX(marks)            AS top_marks
FROM students
GROUP BY department
ORDER BY avg_marks DESC;
` },
      { path: 'README.md', content: readme(title, 'Run Project runs every .sql file in name order (01_schema.sql, 02_data.sql, 03_queries.sql …) on a fresh SQLite database, and shows each SELECT as a table. The database starts empty on every Run, so keep CREATE TABLE and INSERT statements in the files. Build checks every statement without printing the tables.\n\nSQLite supports standard SQL: JOIN, GROUP BY, subqueries, views, triggers, foreign keys and window functions such as RANK() OVER (...).') },
    ],
  },
  {
    id: 'web', label: 'Web', runtime: 'web', entry: 'index.html', stdin: '',
    blurb: 'HTML + CSS + JS with live preview',
    files: title => [
      { path: 'index.html', content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <link rel="stylesheet" href="css/style.css" />
</head>
<body>
  <header class="nav">
    <strong>${title}</strong>
    <nav><a href="#">Home</a><a href="#">About</a></nav>
  </header>
  <main class="hero">
    <h1>${title}</h1>
    <p>Start building your project here.</p>
    <form id="add-form">
      <input id="name" placeholder="Add an item" required />
      <button>Add</button>
    </form>
    <ul id="list"></ul>
  </main>
  <script src="js/app.js"></script>
</body>
</html>
` },
      { path: 'css/style.css', content: `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; color: #0f172a; background: #f8fafc; }
.nav { display: flex; justify-content: space-between; align-items: center; padding: 14px 24px; background: #fff; border-bottom: 1px solid #e2e8f0; }
.nav a { margin-left: 16px; color: #334155; text-decoration: none; }
.hero { max-width: 640px; margin: 40px auto; padding: 0 20px; }
form { display: flex; gap: 8px; margin: 20px 0; }
input { flex: 1; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; }
button { padding: 10px 16px; border: 0; border-radius: 8px; color: #fff; background: #f97316; font-weight: 600; cursor: pointer; }
li { padding: 10px 12px; margin-bottom: 6px; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; list-style: none; }
ul { padding: 0; }
` },
      { path: 'js/app.js', content: `const form = document.getElementById('add-form');
const list = document.getElementById('list');

form.addEventListener('submit', event => {
  event.preventDefault();
  const input = document.getElementById('name');
  const item = document.createElement('li');
  item.textContent = input.value;
  list.appendChild(item);
  console.log('Added:', input.value);
  input.value = '';
});
` },
      { path: 'README.md', content: readme(title, 'The Preview panel shows index.html with its CSS and JS. Console shows console.log output.') },
    ],
  },
  {
    id: 'react', label: 'React', runtime: 'react', entry: 'src/main.jsx', stdin: '',
    blurb: 'Components, pages and routing, compiled live',
    files: title => [
      { path: 'index.html', content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.jsx"></script>
</body>
</html>
` },
      { path: 'src/main.jsx', content: `import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
` },
      { path: 'src/App.jsx', content: `import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import About from './pages/About';

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
` },
      { path: 'src/components/Navbar.jsx', content: `import { NavLink } from 'react-router-dom';

export default function Navbar() {
  return (
    <header className="nav">
      <strong>${title}</strong>
      <nav>
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/about">About</NavLink>
      </nav>
    </header>
  );
}
` },
      { path: 'src/components/ItemCard.jsx', content: `export default function ItemCard({ item, onRemove }) {
  return (
    <li className="card">
      <span>{item.name}</span>
      <button className="link" onClick={() => onRemove(item.id)}>Remove</button>
    </li>
  );
}
` },
      { path: 'src/pages/Home.jsx', content: `import { useState } from 'react';
import ItemCard from '../components/ItemCard';

export default function Home() {
  const [items, setItems] = useState([]);
  const [name, setName] = useState('');

  const add = event => {
    event.preventDefault();
    if (!name.trim()) return;
    setItems([...items, { id: Date.now(), name: name.trim() }]);
    console.log('Added:', name);
    setName('');
  };

  return (
    <section className="hero">
      <h1>${title}</h1>
      <p>Start building your project here.</p>
      <form onSubmit={add}>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Add an item" />
        <button>Add</button>
      </form>
      <ul>
        {items.map(item => (
          <ItemCard key={item.id} item={item} onRemove={id => setItems(items.filter(i => i.id !== id))} />
        ))}
      </ul>
    </section>
  );
}
` },
      { path: 'src/pages/About.jsx', content: `export default function About() {
  return (
    <section className="hero">
      <h1>About</h1>
      <p>Describe the project, its modules and the team here.</p>
    </section>
  );
}
` },
      { path: 'src/index.css', content: `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; color: #0f172a; background: #f8fafc; }
.nav { display: flex; justify-content: space-between; align-items: center; padding: 14px 24px; background: #fff; border-bottom: 1px solid #e2e8f0; }
.nav a { margin-left: 16px; color: #334155; text-decoration: none; }
.nav a.active { color: #f97316; font-weight: 600; }
.container { max-width: 720px; margin: 0 auto; padding: 0 20px; }
.hero { margin: 40px 0; }
form { display: flex; gap: 8px; margin: 20px 0; }
input { flex: 1; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; }
button { padding: 10px 16px; border: 0; border-radius: 8px; color: #fff; background: #f97316; font-weight: 600; cursor: pointer; }
ul { padding: 0; }
.card { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; margin-bottom: 6px; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; list-style: none; }
.link { padding: 0; background: none; color: #dc2626; font-weight: 500; }
` },
      { path: 'package.json', content: '{\n  "name": "mini-project",\n  "private": true,\n  "dependencies": {\n    "react": "18.3.1",\n    "react-dom": "18.3.1",\n    "react-router-dom": "6.26.2"\n  }\n}\n' },
      { path: 'README.md', content: readme(title, 'The Preview panel compiles src/ live (entry: src/main.jsx). Available packages: react, react-dom, react-router-dom. CSS files can be imported from components.') },
    ],
  },
  {
    id: 'angular', label: 'Angular', runtime: 'angular', entry: 'src/main.ts', stdin: '',
    blurb: 'Standalone components, routing and a service',
    files: title => [
      { path: 'src/index.html', content: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <app-root></app-root>
</body>
</html>
` },
      { path: 'src/main.ts', content: `import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, appConfig).catch(err => console.error(err));
` },
      { path: 'src/app/app.config.ts', content: `import { ApplicationConfig } from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  // Hash URLs (#/about) work everywhere, including the workspace preview
  providers: [provideRouter(routes, withHashLocation())],
};
` },
      { path: 'src/app/app.routes.ts', content: `import { Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home.component';
import { AboutComponent } from './pages/about/about.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'about', component: AboutComponent },
  { path: '**', redirectTo: '' },
];
` },
      { path: 'src/app/app.component.ts', content: `import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent {
  title = '${title.replace(/'/g, "\\'")}';
}
` },
      { path: 'src/app/app.component.html', content: `<app-navbar [title]="title"></app-navbar>
<main class="container">
  <router-outlet></router-outlet>
</main>
` },
      { path: 'src/app/app.component.css', content: `.container { max-width: 720px; margin: 0 auto; padding: 0 20px; }
` },
      { path: 'src/app/components/navbar/navbar.component.ts', content: `import { Component, Input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: \`
    <header class="nav">
      <strong>{{ title }}</strong>
      <nav>
        <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Home</a>
        <a routerLink="/about" routerLinkActive="active">About</a>
      </nav>
    </header>
  \`,
  styles: [\`
    .nav { display: flex; justify-content: space-between; align-items: center; padding: 14px 24px; background: #fff; border-bottom: 1px solid #e2e8f0; }
    a { margin-left: 16px; color: #334155; text-decoration: none; }
    a.active { color: #dd0031; font-weight: 600; }
  \`],
})
export class NavbarComponent {
  @Input() title = '';
}
` },
      { path: 'src/app/services/item.service.ts', content: `import { Injectable } from '@angular/core';

export interface Item {
  id: number;
  name: string;
}

@Injectable({ providedIn: 'root' })
export class ItemService {
  private items: Item[] = [];

  getAll(): Item[] {
    return this.items;
  }

  add(name: string): Item {
    const item = { id: Date.now(), name };
    this.items.push(item);
    return item;
  }

  remove(id: number): void {
    this.items = this.items.filter(i => i.id !== id);
  }
}
` },
      { path: 'src/app/pages/home/home.component.ts', content: `import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ItemService } from '../../services/item.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './home.component.html',
})
export class HomeComponent {
  name = '';

  constructor(public itemService: ItemService) {}

  add(): void {
    if (!this.name.trim()) return;
    const item = this.itemService.add(this.name.trim());
    console.log('Added:', item.name);
    this.name = '';
  }
}
` },
      { path: 'src/app/pages/home/home.component.html', content: `<section class="hero">
  <h1>${title}</h1>
  <p>Start building your project here.</p>
  <form (ngSubmit)="add()">
    <input [(ngModel)]="name" name="name" placeholder="Add an item" />
    <button type="submit">Add</button>
  </form>
  <ul>
    @for (item of itemService.getAll(); track item.id) {
      <li class="card">
        <span>{{ item.name }}</span>
        <button type="button" class="link" (click)="itemService.remove(item.id)">Remove</button>
      </li>
    } @empty {
      <li class="empty">No items yet.</li>
    }
  </ul>
</section>
` },
      { path: 'src/app/pages/about/about.component.ts', content: `import { Component } from '@angular/core';

@Component({
  selector: 'app-about',
  standalone: true,
  template: \`
    <section class="hero">
      <h1>About</h1>
      <p>Describe the project, its modules and the team here.</p>
    </section>
  \`,
})
export class AboutComponent {}
` },
      { path: 'src/styles.css', content: `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; color: #0f172a; background: #f8fafc; }
.hero { margin: 40px 0; }
form { display: flex; gap: 8px; margin: 20px 0; }
input { flex: 1; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; }
button { padding: 10px 16px; border: 0; border-radius: 8px; color: #fff; background: #dd0031; font-weight: 600; cursor: pointer; }
ul { padding: 0; }
.card { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; margin-bottom: 6px; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; list-style: none; }
.empty { list-style: none; color: #94a3b8; }
.link { padding: 0; background: none; color: #dc2626; font-weight: 500; }
` },
      { path: 'package.json', content: '{\n  "name": "mini-project",\n  "private": true,\n  "dependencies": {\n    "@angular/common": "17.3.12",\n    "@angular/compiler": "17.3.12",\n    "@angular/core": "17.3.12",\n    "@angular/forms": "17.3.12",\n    "@angular/platform-browser": "17.3.12",\n    "@angular/router": "17.3.12",\n    "rxjs": "7.8.1",\n    "zone.js": "0.14.10"\n  }\n}\n' },
      { path: 'README.md', content: readme(title, 'The Preview panel compiles src/ live with TypeScript and runs Angular in JIT mode (entry: src/main.ts, page: src/index.html). Available packages: @angular/core, common, forms, router, platform-browser, rxjs. Use withHashLocation() for routing.') },
    ],
  },
  {
    id: 'reactnative', label: 'Android', runtime: 'reactnative', entry: 'index.js', stdin: '',
    blurb: 'Android app in React Native, previewed on a phone',
    files: title => [
      { path: 'index.js', content: `import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

AppRegistry.registerComponent(appName, () => App);
` },
      { path: 'app.json', content: JSON.stringify({ name: 'MiniProject', displayName: title }, null, 2) + '\n' },
      { path: 'App.js', content: `import { useState } from 'react';
import { SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import HomeScreen from './src/screens/HomeScreen';
import AboutScreen from './src/screens/AboutScreen';
import { colors } from './src/theme';

const TABS = [
  { key: 'home', label: 'Home', Screen: HomeScreen },
  { key: 'about', label: 'About', Screen: AboutScreen },
];

export default function App() {
  const [tab, setTab] = useState('home');
  const { Screen } = TABS.find(t => t.key === tab);

  return (
    <SafeAreaView style={styles.app}>
      <StatusBar backgroundColor={colors.primaryDark} barStyle="light-content" />
      <View style={styles.appBar}>
        <Text style={styles.appBarTitle}>${title}</Text>
      </View>
      <View style={styles.body}>
        <Screen />
      </View>
      <View style={styles.tabs}>
        {TABS.map(t => (
          <TouchableOpacity key={t.key} style={styles.tab} onPress={() => setTab(t.key)}>
            <Text style={[styles.tabText, tab === t.key && styles.tabOn]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: colors.background },
  appBar: { paddingHorizontal: 16, paddingVertical: 14, backgroundColor: colors.primary, elevation: 4 },
  appBarTitle: { color: '#fff', fontSize: 18, fontWeight: '600' },
  body: { flex: 1 },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: '#fff' },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  tabText: { color: colors.muted, fontWeight: '600' },
  tabOn: { color: colors.primary },
});
` },
      { path: 'src/screens/HomeScreen.js', content: `import { useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, TextInput, ToastAndroid, TouchableOpacity, View } from 'react-native';
import ItemCard from '../components/ItemCard';
import { colors } from '../theme';

export default function HomeScreen() {
  const [items, setItems] = useState([]);
  const [name, setName] = useState('');

  const add = () => {
    if (!name.trim()) return;
    setItems([...items, { id: String(Date.now()), name: name.trim() }]);
    ToastAndroid.show('Added: ' + name.trim(), ToastAndroid.SHORT);
    setName('');
  };

  const remove = item => {
    Alert.alert('Remove item', 'Remove "' + item.name + '"?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', onPress: () => setItems(items.filter(i => i.id !== item.id)) },
    ]);
  };

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>Start building your app here.</Text>
      <View style={styles.row}>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Add an item" onSubmitEditing={add} />
        <TouchableOpacity style={styles.button} onPress={add}>
          <Text style={styles.buttonText}>Add</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={items}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <ItemCard item={item} onRemove={() => remove(item)} />}
        ListEmptyComponent={<Text style={styles.empty}>No items yet.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16 },
  heading: { fontSize: 16, color: colors.text, marginBottom: 12 },
  row: { flexDirection: 'row', marginBottom: 16 },
  input: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#fff', marginRight: 8 },
  button: { backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 18, justifyContent: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 24 },
});
` },
      { path: 'src/screens/AboutScreen.js', content: `import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

export default function AboutScreen() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>About</Text>
      <Text style={styles.text}>Describe the app, its screens and the team here.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text, marginBottom: 8 },
  text: { fontSize: 15, color: colors.muted, lineHeight: 22 },
});
` },
      { path: 'src/components/ItemCard.js', content: `import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../theme';

export default function ItemCard({ item, onRemove }) {
  return (
    <View style={styles.card}>
      <Text style={styles.name}>{item.name}</Text>
      <TouchableOpacity onPress={onRemove}>
        <Text style={styles.remove}>Remove</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, marginBottom: 8, backgroundColor: '#fff', borderRadius: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  name: { fontSize: 15, color: colors.text },
  remove: { color: '#dc2626', fontWeight: '600' },
});
` },
      { path: 'src/theme.js', content: `export const colors = {
  primary: '#3ddc84',
  primaryDark: '#1f9d5c',
  background: '#f4f6f8',
  text: '#0f172a',
  muted: '#64748b',
  border: '#e2e8f0',
};
` },
      { path: 'package.json', content: '{\n  "name": "mini-project",\n  "private": true,\n  "main": "index.js",\n  "dependencies": {\n    "react": "18.2.0",\n    "react-native": "0.74.5"\n  }\n}\n' },
      { path: 'README.md', content: readme(title, 'The Preview panel runs the app on an Android phone frame (entry: index.js, which registers App.js). Use React Native components: View, Text, TextInput, TouchableOpacity, FlatList, Image, StyleSheet, Alert, ToastAndroid and BackHandler.\n\nTo build a real Android APK, copy these files into a new React Native project (npx @react-native-community/cli init) or an Expo project, then run it on a phone or emulator.') },
    ],
  },
]

/** The starter that matches the project's technology ("Java", "Python / Flask", "MERN"…). */
export const recommendedTemplate = (technology = ''): WsTemplate | undefined => {
  const t = technology.toLowerCase()
  const id = /android|react[\s-]?native|expo|mobile|kotlin/.test(t) ? 'reactnative'
    : /java(?!script)|spring/.test(t) ? 'java'
    : /python|django|flask/.test(t) ? 'python'
    : /c\+\+|cpp/.test(t) ? 'cpp'
    : /react|next\.?js/.test(t) ? 'react'
    : /\bgo\b|golang/.test(t) ? 'go'
    : /rust/.test(t) ? 'rust'
    : /php|laravel|codeigniter|wordpress/.test(t) ? 'php'
    : /ruby|rails/.test(t) ? 'ruby'
    : /node|express|mean|javascript|\bjs\b/.test(t) ? 'javascript'
    : /mern/.test(t) ? 'react'
    : /angular/.test(t) ? 'angular'
    : /typescript|\bts\b|nest\.?js/.test(t) ? 'typescript'
    : /\bsql\b|sqlite|mysql|postgres|oracle|dbms|database/.test(t) ? 'sqlite'
    : /html|css|web|vue|frontend|front-end/.test(t) ? 'web'
    : /(^|[^a-z])c([^a-z#+]|$)/.test(t) ? 'c'
    : ''
  return WS_TEMPLATES.find(x => x.id === id)
}

/* ── ECE projects: a schematic (circuit.json) designed in the ECE Virtual Labs simulator, plus its netlist ── */
const eceStarter = (kit: Kit, title: string): ProjectFile[] => {
  const c: Circuit = emptyCircuit(kit)
  if (kit === 'analog') c.parts.push({ id: 'gnd', type: 'ground', name: 'GND1', x: 0, y: 160, rot: 0, props: {} })
  c.notes.push({ id: 'title', x: -200, y: -140, text: codeTitle(title).slice(0, 60) })
  return [
    { path: 'circuit.json', content: JSON.stringify(c) },
    { path: 'netlist.cir', content: netlistText(c, codeTitle(title)) },
    { path: 'README.md', content: readme(title, kit === 'analog'
      ? 'Design the circuit in the ECE Circuit Lab on the Source Code step: place components, wire them, add Scope Probes and press Run. circuit.json is the schematic; netlist.cir (the component list with its nodes) and results.txt (your latest measurements) are updated automatically when you save.'
      : 'Design the logic circuit in the Digital Logic workspace on the Source Code step: inputs, gates, flip-flops and output LEDs. circuit.json is the schematic; netlist.cir and results.txt (truth table) are updated automatically.') },
  ]
}
export const ECE_TEMPLATES: WsTemplate[] = [
  { id: 'circuit', label: 'ECE Circuit Lab', runtime: 'circuit', entry: 'netlist.cir', stdin: '', blurb: 'Analog / electronic circuit in the simulator: R, L, C, diodes, transistors, op-amps, 555, sensors, oscilloscope', files: t => eceStarter('analog', t) },
  { id: 'logic', label: 'Digital Logic (VLSI)', runtime: 'logic', entry: 'netlist.cir', stdin: '', blurb: 'Digital circuit in the logic simulator: gates, flip-flops, counters, truth tables and timing diagrams', files: t => eceStarter('digital', t) },
]
/** Every choice on a project's Language step: code runtimes and the ECE simulators. */
export const LANGUAGE_TEMPLATES: WsTemplate[] = [...WS_TEMPLATES, ...ECE_TEMPLATES]
/** The recommended choice for a project's technology, including ECE circuit / logic projects. */
export const recommendedLanguage = (technology = ''): WsTemplate | undefined => {
  const t = technology.toLowerCase()
  if (/vlsi|verilog|vhdl|digital (logic|electronics|circuit|design)|logic gate|flip.?flop|\bfpga\b/.test(t)) return ECE_TEMPLATES[1]
  if (/\bece\b|electronic|circuit|analog|amplifier|rectifier|op.?amp|transistor|\b555\b|power supply|oscillator|\beee\b/.test(t)) return ECE_TEMPLATES[0]
  return recommendedTemplate(technology)
}
