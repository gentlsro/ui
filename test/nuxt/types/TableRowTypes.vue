<script setup lang="ts">
// Type-level regression test, compiled by `nuxt typecheck` (never rendered).
// Table slot props must carry the row type given to `rows`, not fall back to `IItem` or `any`.
// Each `@vue-expect-error` fails the typecheck when the row type is lost.

type ITaskRow = {
  id: string
  name: string
  depth: number
  status?: { name: string }
}

const STATUS_FIELD = 'status.name'

const rows: ITaskRow[] = []

function getTaskName(row: ITaskRow) {
  return row.name
}

function handleRowClick(payload: { row: ITaskRow }) {
  return payload.row.id
}

const loadData = {
  fnc: async () => ({ rows: [] as ITaskRow[] }),
}
</script>

<template>
  <Table
    :rows
    :row-class="row => row.depth > 0 ? 'nested' : undefined"
    :to="row => `/tasks/${row.id}`"
    :row-detail-config="{ expandable: row => row.depth === 0 }"
    @click:row="handleRowClick"
  >
    <!-- Static cell slot -->
    <template #name="{ row, value }">
      {{ getTaskName(row) }} {{ row.depth.toFixed() }} {{ value }}
      <!-- @vue-expect-error `doesNotExist` is not on the row -->
      {{ row.doesNotExist }}
    </template>

    <!-- Dynamic cell slot -->
    <template #[STATUS_FIELD]="{ row }">
      {{ row.status?.name.toUpperCase() }} {{ getTaskName(row) }}
      <!-- @vue-expect-error `doesNotExist` is not on the row -->
      {{ row.doesNotExist }}
    </template>

    <template #row-actions="{ row }">
      {{ getTaskName(row) }}
      <!-- @vue-expect-error `doesNotExist` is not on the row -->
      {{ row.doesNotExist }}
    </template>

    <template #row-inside="{ row }">
      {{ getTaskName(row) }}
      <!-- @vue-expect-error `doesNotExist` is not on the row -->
      {{ row.doesNotExist }}
    </template>

    <template #row-detail="{ row }">
      {{ getTaskName(row) }}
      <!-- @vue-expect-error `doesNotExist` is not on the row -->
      {{ row.doesNotExist }}
    </template>
  </Table>

  <!-- Row callbacks get the row type -->
  <!-- @vue-expect-error `doesNotExist` is not on the row -->
  <Table
    :rows
    :to="row => `/tasks/${row.doesNotExist}`"
  />

  <!-- @vue-expect-error `doesNotExist` is not on the row -->
  <Table
    :rows
    :row-class="row => row.doesNotExist"
  />

  <!-- Full row slot -->
  <Table :rows>
    <template #row="{ row }">
      {{ getTaskName(row) }}
      <!-- @vue-expect-error `doesNotExist` is not on the row -->
      {{ row.doesNotExist }}
    </template>
  </Table>

  <!-- Rows loaded by `loadData`: the row type is given with `@vue-generic` -->
  <!-- @vue-generic {ITaskRow} -->
  <Table
    :load-data
    @click:row="handleRowClick"
  >
    <template #name="{ row }">
      {{ getTaskName(row) }}
      <!-- @vue-expect-error `doesNotExist` is not on the row -->
      {{ row.doesNotExist }}
    </template>
  </Table>

  <!-- Without a row type, slots keep the loose `IItem` row and callbacks typed by the consumer still fit -->
  <Table
    :load-data
    :to="(row: ITaskRow) => `/tasks/${row.id}`"
    @click:row="handleRowClick"
  >
    <template #name="{ row }">
      {{ row.anything }}
    </template>
  </Table>

  <Tree :model-value="rows">
    <template #node="{ node }">
      {{ getTaskName(node.ref) }}
      <!-- @vue-expect-error `doesNotExist` is not on the node item -->
      {{ node.ref.doesNotExist }}
    </template>
  </Tree>
</template>
