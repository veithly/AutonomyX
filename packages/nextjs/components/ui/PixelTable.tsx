"use client";

import React from "react";

interface Column<T> {
  header: string;
  accessor: (item: T) => React.ReactNode;
  className?: string;
}

interface PixelTableProps<T> {
  data: T[];
  columns: Column<T>[];
  emptyMessage?: string;
}

export function PixelTable<T extends { id: string | number }>({
  data,
  columns,
  emptyMessage = "No data found.",
}: PixelTableProps<T>) {
  return (
    <div className="w-full border-2 border-black shadow-[4px_4px_0px_#000] bg-white">
      <table className="w-full border-collapse font-mono text-sm">
        <thead>
          <tr className="border-b-2 border-black bg-black text-white">
            {columns.map((col, i) => (
              <th
                key={i}
                className={`p-3 text-left font-pixel text-xs uppercase tracking-wider ${col.className || ""}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="p-8 text-center text-neutral-500 font-pixel text-xs">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map(item => (
              <tr
                key={item.id}
                className="border-b border-black last:border-0 hover:bg-neutral-100 transition-colors group"
              >
                {columns.map((col, j) => (
                  <td key={j} className={`p-3 ${col.className || ""}`}>
                    {col.accessor(item)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}








