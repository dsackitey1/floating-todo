import { useState } from "react";
import { useEffect } from "react";
import { v4 as uuidv4 } from "uuid";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";

/* ======== HELPER ====== */
import {
  format,
  isToday,
  isTomorrow,
  differenceInCalendarDays,
  getWeek,
  startOfWeek,
} from "date-fns";

function formatDueDate(dateStr: string) {
  const date = new Date(dateStr);
  const today = new Date();

  if (isToday(date)) return "Today";
  if (isTomorrow(date)) return "Tomorrow";

  const diffDays = differenceInCalendarDays(date, today);

  const currentWeek = getWeek(today);
  const todoWeek = getWeek(date);

  if (diffDays <= 7 && todoWeek === currentWeek) {
    // later this week
    return format(date, "EEEE"); // "Thursday"
  } else if (todoWeek === currentWeek + 1) {
    return `Next ${format(date, "EEEE")}`; // "Next Thursday"
  } else if (diffDays <= 14) {
    return "In 2 weeks";
  } else if (diffDays <= 21) {
    return "In 3 weeks";
  } else if (diffDays <= 31) {
    return "In a month";
  } else {
    return format(date, "MMM d"); // fallback for distant dates
  }
}


/* ================= TYPES ================= */

export type TodoItem = {
  id: string;
  text: string;
  completed: boolean;
  dueDate?: string;
  gridQuadrant?: 1 | 2 | 3 | 4;
  deleted?: boolean;
};

/* ================= DRAGGABLE TODO ================= */

function DraggableTodo({
  todo,
  toggle,
  updateDueDate,
  deleteTodo,
}: {
  todo: TodoItem;
  toggle: () => void;
  updateDueDate: (date: string) => void;
  deleteTodo: () => void; // new prop
}) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: todo.id,
  });

  const style = {
    transform: transform
      ? `translate(${transform.x}px, ${transform.y}px)`
      : undefined,
    border: "1px solid #ccc",
    padding: "4px",
    marginBottom: "4px",
    background: "#f9f9f9",
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
  };

  return (
      <div ref={setNodeRef} style={style}>
        {/* Drag handle ONLY */}
        <span
          {...listeners}
          {...attributes}
          style={{
            cursor: "grab",
            userSelect: "none",
            padding: "0 4px",
          }}
          aria-label="Drag handle"
        >
          ☰
        </span>

        {/* Checkbox works normally now */}
        <input
          type="checkbox"
          checked={todo.completed}
          onChange={toggle}
        />

        <span
          style={{
            textDecoration: todo.completed ? "line-through" : "none",
          }}
        >
          {todo.text}
          {todo.dueDate && ` (due ${formatDueDate(todo.dueDate)})`}
        </span>

        <input
          type="date"
          value={todo.dueDate ?? ""}
          onChange={(e) => updateDueDate(e.target.value)}
          style={{ marginLeft: "8px", fontSize: "0.8em" }}
        />

      <button onClick={deleteTodo} style={{marginLeft: "8px" }}>🗑</button>
      </div>

  );
}

/*quadrant names */
const quadrantNames = {
  1: "Start Here: Due Today x Easy",
  2: "On Hold: Due Later x Hard",
  3: "Scary Hour (3 max): Due Today x Hard",
  4: "Break down: Due Later x Hard",
};

const quadrantColors = {
  1: "#ddddff", // light blue
  2: "#ddddff", // light blue
  3: "#ffdddd", // light red
  4: "#ddddff", // light blue
};

/* ================= DROPPABLE QUADRANT ================= */
function Quadrant({
  id,
  todos,
  toggleTodo,
  removeFromGrid,
}: {
  id: 1 | 2 | 3 | 4;
  todos: TodoItem[];
  toggleTodo: (id: string) => void;
  removeFromGrid: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `q${id}`,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        border: "2px dashed black",
        padding: "8px",
        minHeight: "100px",
        background: isOver ? "#eef" : quadrantColors[id],
      }}
    >
      <strong>{quadrantNames[id]}</strong>
      {todos.map((t) => (
        <div
          key={t.id}
          style={{ fontSize: "0.9em", display: "flex", alignItems: "center", justifyContent: "space-between" }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={t.completed}
              onChange={() => toggleTodo(t.id)}
            />
            <span
              style={{
                textDecoration: t.completed ? "line-through" : "none",
                marginLeft: "4px",
              }}
            >
              {t.text}
              {t.dueDate && ` (due ${t.dueDate})`}
            </span>
          </div>
          <button onClick={() => removeFromGrid(t.id)}>×</button>
        </div>
      ))}
    </div>
  );
}

/* ================= MAIN APP ================= */

export default function App() {
  const [todos, setTodos] = useState<TodoItem[]>(() => {
    const saved = localStorage.getItem("todos");
    return saved ? JSON.parse(saved) : [];
  });

  const [text, setText] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [showDue, setShowDue] = useState(true);
  const [showNoDue, setShowNoDue] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showDeleted, setShowDeleted] = useState(false);

  const deleteTodo = (id: string) => {
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, deleted: true, gridQuadrant: undefined } : t))
    );
  };

  const recoverTodo = (id: string) => {
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, deleted: false } : t))
    );
  };

  const updateDueDate = (id: string, date: string) => {
    setTodos((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, dueDate: date || undefined }
          : t
      )
    );
  };

  const sensors = useSensors(useSensor(PointerSensor));

  useEffect(() => {
    localStorage.setItem("todos", JSON.stringify(todos));
  }, [todos]);

  /* ===== ADD TODO ===== */

  const addTodo = () => {
    if (!text.trim()) return;

    setTodos([
      ...todos,
      {
        id: uuidv4(),
        text,
        completed: false,
        dueDate: dueDate || undefined,
      },
    ]);

    setText("");
    setDueDate("");
  };

  /* ===== DRAG HANDLER ===== */

  const handleDragEnd = (event: any) => {
    const { active, over } = event;
    if (!over) return;

    const quadrant = Number(over.id.replace("q", "")) as 1 | 2 | 3 | 4;

    setTodos((prev) =>
      prev.map((t) =>
        t.id === active.id ? { ...t, gridQuadrant: quadrant } : t
      )
    );
  };

  /* ===== DERIVED LISTS ===== */


  const withDue = todos
    .filter((t) => t.dueDate && !t.deleted)
    .sort((a, b) =>
      a.completed === b.completed ? a.dueDate!.localeCompare(b.dueDate!) : a.completed ? 1 : -1
    );

  const withoutDue = todos
    .filter((t) => !t.dueDate && !t.deleted)
    .sort((a, b) =>
      a.completed === b.completed ? 0 : a.completed ? 1 : -1
    );

  const byQuadrant = (q: 1 | 2 | 3 | 4) =>
    todos.filter((t) => t.gridQuadrant === q && !t.deleted);



  /* ================= RENDER ================= */

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div style={{ padding: "1rem", fontFamily: "Arial, Helvetica, sans-serif" }}>
        <h1>Floating To-Do List</h1>
        <p> Enter everything you have to do as you come up with it. Add due dates. Every day, fill the grid and complete the grid tasks. Repeat.
        </p>

        {/* Controls */}
        <button onClick={() => setShowDue(!showDue)}>Toggle Due</button>
        <button onClick={() => setShowNoDue(!showNoDue)}>Toggle No Due</button>
        <button onClick={() => setShowGrid(!showGrid)}>Toggle Grid</button>
        <button onClick={() => setShowDeleted((s) => !s)}>
          {showDeleted ? "Hide Deleted" : "Show Deleted"}
        </button>

        <div style={{ marginBottom: "0.5rem" }}>
          <button
            onClick={() =>
            setTodos((prev) => prev.map((t) => ({ ...t, gridQuadrant: undefined })))
            }
          >
            Clear Grid
          </button>
        </div>

        {/* Add Todo */}
        <div style={{ marginTop: "1rem" }}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Todo text"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <button onClick={addTodo}>Add</button>
        </div>

        {/* Lists */}
        <div style={{ display: "flex", gap: "1rem", marginTop: "1rem" }}>
          {showDue && (
            <div style={{ flex: 1, maxHeight: 200, overflowY: "auto" }}>
              <h3>With Due Date</h3>
              {withDue.map((t) => (
                <DraggableTodo
                  key={t.id}
                  todo={t}
                  toggle={() =>
                    setTodos((prev) =>
                      prev.map((x) =>
                        x.id === t.id ? { ...x, completed: !x.completed } : x
                      )
                    )
                  }
                  updateDueDate={(date) =>
                    setTodos((prev) =>
                      prev.map((x) =>
                        x.id === t.id ? { ...x, dueDate: date || undefined } : x
                      )
                    )
                  }
                  deleteTodo={() => deleteTodo(t.id)} // pass delete function here
                />
              ))}
            </div>
          )}

          {showNoDue && (
            <div style={{ flex: 1, maxHeight: 200, overflowY: "auto" }}>
              <h3>No Due Date</h3>
              {withoutDue.map((t) => (
                <DraggableTodo
                  key={t.id}
                  todo={t}
                  toggle={() =>
                    setTodos((prev) =>
                      prev.map((x) =>
                        x.id === t.id ? { ...x, completed: !x.completed } : x
                      )
                    )
                  }
                  updateDueDate={(date) =>
                    setTodos((prev) =>
                      prev.map((x) =>
                        x.id === t.id ? { ...x, dueDate: date || undefined } : x
                      )
                    )
                  }
                  deleteTodo={() => deleteTodo(t.id)} // pass delete function here
                />
              ))}
            </div>
          )}
        </div>

        {/* Grid */}
        {showGrid && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "1rem",
              marginTop: "1rem",
            }}
          >
            {[1, 2, 3, 4].map((q) => (
              <Quadrant 
                key={q} 
                id={q as 1 | 2 | 3 | 4} 
                todos={byQuadrant(q as any)}
                toggleTodo={(id: string) =>
                 setTodos((prev) => 
                  prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
                 )
                }
                removeFromGrid={(id: string) =>
                  setTodos((prev) =>
                    prev.map((t) =>
                      t.id === id ? { ...t, gridQuadrant: undefined } : t))}
                
              />
            ))}
          </div>
        )}
        {/* Deleted Todos List */}
        {showDeleted && (
          <div style={{ marginTop: "1rem" }}>
          <h3>Deleted Todos</h3>
            {todos.filter((t) => t.deleted).map((t) => (
              <div key={t.id} style={{ display: "flex", alignItems: "center" }}>
                <span style={{ textDecoration: "line-through", marginRight: "8px" }}>
                  {t.text}
                  {t.dueDate && ` (due ${formatDueDate(t.dueDate)})`}
                </span>
                <button onClick={() => recoverTodo(t.id)}>Recover</button>
              </div>
            ))}
          </div>
        )}

      </div>
    </DndContext>
  );
}
