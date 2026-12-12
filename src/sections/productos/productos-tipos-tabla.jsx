'use client';

import { useState, useEffect, forwardRef, useCallback, useImperativeHandle } from 'react';

import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import { esES } from '@mui/x-data-grid/locales';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import {
  DataGrid,
  gridClasses,
  GridToolbarContainer,
  GridToolbarQuickFilter,
} from '@mui/x-data-grid';

import {
  eliminarTipoProducto,
  getTablaTiposProductos,
  actualizarTipoProducto,
} from 'src/actions/productos';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';

// ----------------------------------------------------------------------

const ProductosTiposTabla = forwardRef(({ soloSinPlural = false, onStatsChange }, ref) => {
  const [isLoading, setIsLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [rows, setRows] = useState([]);
  const [rowsCount, setRowsCount] = useState(0);
  const [editedRows, setEditedRows] = useState({});
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 10,
  });
  const [filterModel, setFilterModel] = useState({ items: [] });

  const fetchTableData = useCallback(async () => {
    setIsLoading(true);
    const data = await getTablaTiposProductos(paginationModel, filterModel, soloSinPlural);
    const fetchedRows = data?.rows || [];
    setRows(fetchedRows);
    setRowsCount(data?.totalRows || 0);
    setEditedRows({});
    if (onStatsChange) {
      onStatsChange({
        totalGeneral: data?.totalGeneral || 0,
        sinPluralCount: data?.sinPluralCount || 0,
      });
    }
    setIsLoading(false);
  }, [filterModel, onStatsChange, paginationModel, soloSinPlural]);

  useImperativeHandle(ref, () => ({
    fetchTableData: () => fetchTableData(),
  }));

  useEffect(() => {
    setPaginationModel((prev) => (prev.page === 0 ? prev : { ...prev, page: 0 }));
  }, [soloSinPlural]);

  useEffect(() => {
    fetchTableData();
  }, [fetchTableData]);

  const getRowFieldValue = (row, field) => {
    if (editedRows[row.id] && editedRows[row.id][field] !== undefined) {
      return editedRows[row.id][field];
    }
    return row[field] ?? '';
  };

  const isRowDirty = (row) => {
    const edited = editedRows[row.id];
    if (!edited) return false;
    const nombreActual = edited.nombre !== undefined ? edited.nombre : (row.nombre ?? '');
    const pluralActual = edited.plural !== undefined ? edited.plural : (row.plural ?? '');
    return nombreActual !== (row.nombre ?? '') || pluralActual !== (row.plural ?? '');
  };

  const handleFieldChange = (id, field, value) => {
    setEditedRows((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value,
      },
    }));
  };

  const handleGuardar = async (row) => {
    const nombre = getRowFieldValue(row, 'nombre').trim();
    const plural = getRowFieldValue(row, 'plural').trim();

    if (!nombre) {
      toast.error('El nombre no puede estar vacío');
      return;
    }

    setSavingId(row.id);
    const res = await actualizarTipoProducto(row.id, nombre, plural);
    setSavingId(null);

    if (res.type === 'error') {
      toast.error(res.message);
      return;
    }

    toast.success(res.message);
    fetchTableData();
  };

  const handleEliminar = async (id) => {
    setSavingId(id);
    const res = await eliminarTipoProducto(id);
    setSavingId(null);

    if (res.type === 'error') {
      toast.error(res.message);
      return;
    }

    toast.success(res.message);
    fetchTableData();
  };

  const handleInputKeyDown = (e, row) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      handleGuardar(row);
    } else {
      e.stopPropagation();
    }
  };

  const columns = [
    {
      field: 'actions',
      headerName: 'Acciones',
      align: 'center',
      headerAlign: 'center',
      width: 100,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: (params) => {
        const dirty = isRowDirty(params.row);
        const busy = savingId === params.row.id;

        return (
          <Stack direction="row" alignItems="center" spacing={0.5}>
            <Tooltip title="Guardar" placement="top" arrow>
              <span>
                <IconButton
                  size="small"
                  color={dirty ? 'primary' : 'default'}
                  disabled={busy}
                  onClick={() => handleGuardar(params.row)}
                >
                  <Iconify icon="mingcute:check-fill" width={18} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Eliminar" placement="top" arrow>
              <span>
                <IconButton
                  size="small"
                  color="error"
                  disabled={busy}
                  onClick={() => handleEliminar(params.row.id)}
                >
                  <Iconify icon="solar:trash-bin-trash-bold" width={18} />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        );
      },
    },
    {
      field: 'nombre',
      headerName: 'Tipo (singular)',
      flex: 1,
      minWidth: 200,
      hideable: false,
      filterable: false,
      sortable: false,
      disableColumnMenu: true,
      renderCell: (params) => (
        <TextField
          size="small"
          fullWidth
          value={getRowFieldValue(params.row, 'nombre')}
          onChange={(e) => handleFieldChange(params.row.id, 'nombre', e.target.value)}
          onKeyDown={(e) => handleInputKeyDown(e, params.row)}
          inputProps={{ maxLength: 150 }}
        />
      ),
    },
    {
      field: 'plural',
      headerName: 'Plural',
      flex: 1,
      minWidth: 200,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: (params) => (
        <TextField
          size="small"
          fullWidth
          placeholder="Sin plural registrado"
          value={getRowFieldValue(params.row, 'plural')}
          onChange={(e) => handleFieldChange(params.row.id, 'plural', e.target.value)}
          onKeyDown={(e) => handleInputKeyDown(e, params.row)}
          inputProps={{ maxLength: 150 }}
        />
      ),
    },
  ];

  return (
    <DataGrid
      rows={rows}
      columns={columns}
      pagination
      slots={{
        toolbar: CustomToolbar,
        noRowsOverlay: () => (
          <EmptyContent
            title={
              soloSinPlural
                ? 'No hay tipos pendientes de plural'
                : 'No hay tipos de productos registrados'
            }
          />
        ),
        noResultsOverlay: () => <EmptyContent title="No se encontraron resultados" />,
      }}
      localeText={esES.components.MuiDataGrid.defaultProps.localeText}
      loading={isLoading}
      filterMode="server"
      paginationMode="server"
      paginationModel={paginationModel}
      onPaginationModelChange={setPaginationModel}
      onFilterModelChange={(newModel) => {
        setFilterModel(newModel);
        setPaginationModel((prev) => ({ ...prev, page: 0 }));
      }}
      initialState={{
        density: 'compact',
      }}
      pageSizeOptions={[5, 10, 25, 50]}
      rowCount={rowsCount}
      getRowHeight={() => 'auto'}
      disableRowSelectionOnClick
      sx={{
        '--DataGrid-overlayHeight': '220px',
        [`& .${gridClasses.cell}`]: { alignItems: 'center', display: 'inline-flex' },
        '&.MuiDataGrid-root--densityCompact .MuiDataGrid-cell': { py: '6px' },
      }}
    />
  );
});

function CustomToolbar() {
  return (
    <GridToolbarContainer sx={{ '.MuiInputBase-input': { py: '0.5rem !important' } }}>
      <GridToolbarQuickFilter
        debounceMs={400}
        placeholder="Buscar tipo o plural..."
        quickFilterParser={(searchInput) =>
          searchInput
            .split(',')
            .map((value) => value.trim())
            .filter((value) => value !== '')
        }
        quickFilterFormatter={(quickFilterValues) => quickFilterValues.join(', ')}
      />
    </GridToolbarContainer>
  );
}

export default ProductosTiposTabla;
