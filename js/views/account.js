export default `
    <p class="account-status" role="status">{{ busy ? 'Procesando…' : status }}</p>
    <div v-if="!signedIn" class="account-auth">
      <div class="account-auth-image" aria-hidden="true"></div>
      <section class="account-auth-content" aria-labelledby="access-title">
      <h2 id="access-title">{{ mode === 'login' ? 'Inicia sesión' : 'Crea tu cuenta' }}</h2>
      <p class="account-muted">Guarda tu carrito y consulta tus pedidos desde tu cuenta.</p>
      <form v-if="mode === 'login'" key="login" @submit.prevent="login">
        <label>Usuario o correo <input name="identifier" required autocomplete="username"></label>
        <label>Contraseña <input name="password" type="password" required autocomplete="current-password"></label>
        <button class="account-primary" :disabled="busy">Iniciar sesión</button>
        <button type="button" :disabled="busy" @click="mode = 'register'">Crear cuenta</button>
      </form>
      <form v-else key="register" @submit.prevent="register">
        <label>Nombre de usuario <input name="nombre_usuario" required minlength="3" maxlength="60" autocomplete="username"></label>
        <label>Nombre completo <input name="nombre" required maxlength="160" autocomplete="name"></label>
        <label>Correo <input name="correo" required type="email" maxlength="254" autocomplete="email"></label>
        <label>Teléfono <input name="telefono" type="tel" maxlength="30" autocomplete="tel"></label>
        <label>Contraseña <input name="password" type="password" required minlength="10" maxlength="128" autocomplete="new-password"></label>
        <label class="account-check"><input name="mayor_edad" type="checkbox" required> Declaro ser mayor de edad.</label>
        <label class="account-check"><input name="acepta_terminos" type="checkbox" required> Acepto que la tienda use mis datos de contacto para gestionar mis pedidos.</label>
        <button class="account-primary" :disabled="busy">Registrarme</button>
        <button type="button" :disabled="busy" @click="mode = 'login'">Volver al inicio de sesión</button>
      </form>
      </section>
    </div>
    <template v-else>
      <div class="account-welcome">
        <div><p class="account-role">{{ isAdmin ? 'Administración' : 'Cuenta de cliente' }}</p><h2>Hola, {{ user.nombre }}</h2><p>{{ user.correo }}</p></div>
        <button :disabled="busy" @click="logout">Cerrar sesión</button>
      </div>
      <nav class="account-navigation" aria-label="Secciones de tu cuenta">
        <button v-if="isCustomer" :aria-pressed="activePanel === 'pedidos'" @click="panel = 'pedidos'">Mis pedidos</button>
        <button v-if="isAdmin" :aria-pressed="activePanel === 'inventario'" @click="panel = 'inventario'">Inventario</button>
        <button v-if="isAdmin" :aria-pressed="activePanel === 'operaciones'" @click="panel = 'operaciones'">Operaciones</button>
        <button v-if="isAdmin" :aria-pressed="activePanel === 'compras'" @click="panel = 'compras'">Compras a proveedores</button>
        <button v-if="isAdmin" :disabled="busy" @click="openProducts">Productos y precios</button>
        <button v-if="isAdmin" :disabled="busy" @click="run(() => {selected='factura'; panel='registros'; order=null; return loadTable()})">Facturas</button>
        <button v-if="isAdmin" :aria-pressed="activePanel === 'registros'" @click="panel = 'registros'">Tablas</button>
        <button :aria-pressed="activePanel === 'seguridad'" @click="panel = 'seguridad'">Seguridad</button>
      </nav>
      <section v-if="isCustomer && activePanel === 'pedidos'" id="pedidos" class="account-panel">
        <h2>Mis pedidos</h2>
        <div v-if="!orders.length" class="account-empty"><p>Aún no tienes pedidos.</p><a class="text-link" href="./#catalogo">Explorar el catálogo →</a></div>
        <ul v-else class="account-orders">
          <li v-for="entry in orders" :key="entry.id_pedido">
            <div><strong>Pedido #{{ entry.id_pedido }}</strong><p>{{ new Date(entry.fecha).toLocaleDateString('es-EC') }} · USD {{ entry.subtotal }}</p></div>
            <span class="account-order-state">{{ entry.estado }}</span>
            <div class="account-order-actions"><button :disabled="busy" @click="openOrder(entry.id_pedido)">{{ entry.facturado ? 'Ver pedido y factura' : 'Ver detalle' }}</button>
            <span v-if="entry.pago_simulado">Pagado (simulación)</span><button v-else-if="entry.facturado && entry.estado === 'Pendiente'" :disabled="busy" @click="pay(entry.id_pedido)">Pagar (simulación)</button>
            <button v-if="!entry.facturado && entry.estado === 'Pendiente'" :disabled="busy" @click="cancel(entry.id_pedido)">Cancelar</button></div>
          </li>
        </ul>
        <order-detail v-if="order" :order="order" />
      </section>
      <purchase-panel v-if="isAdmin && activePanel === 'compras'" :options="options" />
      <inventory-panel v-if="isAdmin && activePanel === 'inventario'" />
      <div v-if="isAdmin && activePanel === 'operaciones'" class="account-panel">
        <operations-panel :key="operationVersion" :busy="busy" :load-options="options" @submit="operate"/>
      </div>
      <section v-if="isAdmin && definition && activePanel === 'registros'" class="account-panel">
        <h2>{{ selected === 'producto' ? 'Productos y precios' : 'Administración' }}</h2>
        <label>Tabla <select aria-label="Tabla" v-model="selected" :disabled="busy" @change="run(() => loadTable())">
          <option v-for="table in tables" :key="table.name" :value="table.name">{{ displayLabel(table.name) }}</option>
        </select></label>
        <order-detail v-if="order && selected === 'factura'" :order="order" />
        <template v-if="loadedTable === selected">
        <p v-if="total" aria-live="polite">Mostrando {{ offset + 1 }}–{{ Math.min(offset + limit,total) }} de {{ total }} registros</p>
        <p v-else>Esta tabla aún no tiene registros.</p>
        <div v-if="total" class="table-scroll">
          <table>
            <thead><tr><th scope="col" v-for="column in visibleColumns.filter(c => !c.generated)" :key="column.name">{{ displayLabel(column.name) }}</th><th scope="col">Acciones</th></tr></thead>
            <tbody><tr v-for="row in rows" :key="JSON.stringify(definition.primaryKey.map(key => row[key]))">
              <td v-for="column in visibleColumns.filter(c => !c.generated)" :key="column.name">{{ cellLabel(column,row[column.name]) }}</td>
              <td>
                <button v-if="selected === 'factura'" :disabled="busy" @click="openOrder(row.id_pedido)">Ver factura</button>
                <template v-if="!definition.readonly">
                <button :disabled="busy" @click="edit(row)">Editar</button>
                <button :disabled="busy" @click="remove(row)">Eliminar</button>
                </template><span v-else>Solo lectura</span>
              </td>
            </tr></tbody>
          </table>
        </div>
        <nav v-if="pageCount > 1" class="account-navigation" aria-label="Paginación de registros">
        <button :disabled="busy || offset === 0" @click="run(() => loadTable(0))">Primera</button>
        <button :disabled="busy || offset === 0" @click="run(() => loadTable(offset - limit))">Anterior</button>
        <span>Página {{pageNumber}} de {{pageCount}}</span>
        <button :disabled="busy || offset + limit >= total" @click="run(() => loadTable(offset + limit))">Siguiente</button>
        <button :disabled="busy || pageNumber === pageCount" @click="run(() => loadTable((pageCount-1)*limit))">Última</button>
        </nav>
        <form v-if="selected === 'producto' && productReady" @submit.prevent="save">
          <h3>{{ editKey ? 'Editar producto' : 'Nuevo producto' }}</h3>
          <label>Nombre<input required maxlength="180" v-model.trim="editor.nombre"></label>
          <label>Código SKU<input required maxlength="60" v-model.trim="editor.sku"></label>
          <label>Marca<select aria-label="Marca" required v-model="editor.id_marca"><option disabled value="">Seleccionar</option><option v-for="m in productOptions.id_marca" :value="m.id_marca">{{m.nombre}}</option></select></label>
          <label>Presentación<select aria-label="Presentación" required v-model="editor.id_presentacion"><option disabled value="">Seleccionar</option><option v-for="p in productOptions.id_presentacion" :value="p.id_presentacion">{{p.nombre}}</option></select></label>
          <label>Proveedor<select aria-label="Proveedor" :required="!editKey" v-model="supplierId"><option value="">{{editKey ? 'Conservar proveedores actuales' : 'Seleccionar'}}</option><option v-for="p in productOptions.suppliers" :value="p.id_proveedor">{{p.razon_social}} · {{p.identificacion_fiscal}}</option></select></label>
          <small v-if="!productOptions.suppliers.length">Agrega un proveedor activo en Compras a proveedores.</small>
          <label v-if="supplierId">{{productPackUnits>1 ? 'Costo del proveedor por pack (USD)' : 'Costo del proveedor por botella (USD)'}}<input required type="number" min="0" step="0.01" v-model="supplierCost"></label>
          <label>Precio en USD<input required type="number" min="0" step="0.01" v-model="editor.precio_base"></label>
          <label>Descripción (opcional)<textarea v-model="editor.descripcion"></textarea></label>
          <label>Activo<select v-model="editor.activo"><option :value="true">Sí</option><option :value="false">No</option></select></label>
          <template v-if="!editKey">
            <label>{{productPackUnits>1 ? 'Stock inicial (packs)' : 'Stock inicial (botellas)'}}<input required type="number" min="0" max="99999999999" step="1" v-model="initialStock" aria-describedby="stock-help"></label>
            <small id="stock-help">{{ productPackUnits>1 ? 'Cada pack contiene ' + productPackUnits + ' botellas. Ingresa la cantidad de packs cerrados.' : 'Ingresa las botellas disponibles.' }} Con cero, el producto figurará agotado.</small>
            <label v-if="Number(initialStock)>0">Ubicación de inventario<select required v-model="stockLocation"><option disabled value="">Elige la ubicación</option><option v-for="b in productOptions.bins" :key="b.id_ubicacion" :value="b.id_ubicacion">{{b.label}}</option></select></label>
            <small v-if="Number(initialStock)>0 && !productOptions.bins?.length">Crea una ubicación en Inventario antes de cargar botellas.</small>
          </template>
          <button :disabled="busy">Guardar</button>
          <button v-if="editKey" type="button" :disabled="busy" @click="edit(null)">Cerrar edición</button>
        </form>
        <form v-else-if="selected !== 'producto' && !definition.readonly && (editKey || selected !== 'usuario')" @submit.prevent="save">
          <h3>{{ editKey ? 'Editar registro' : 'Nuevo registro' }}</h3>
          <div class="admin-form-grid">
            <div v-for="column in editorColumns" :key="column.name" class="admin-field">
              <label :for="'admin-'+column.name">{{ displayLabel(column.name) }}</label>
              <span class="admin-field-note">{{ column.required && !column.default ? 'Obligatorio' : column.default && !editKey ? 'Valor automático si lo dejas vacío' : 'Opcional' }}</span>
              <select v-if="references[column.name]" :id="'admin-'+column.name" v-model="editor[column.name]"
                :disabled="busy" :required="column.required && !column.default" @change="validate(column)"
                :aria-invalid="Boolean(errors[column.name])" :aria-describedby="'help-'+column.name+' error-'+column.name">
                <option value="">{{column.required && !column.default ? 'Seleccionar' : 'Sin selección'}}</option>
                <option v-for="[key,label] in related[references[column.name].table]" :key="key" :value="key">{{label}}</option>
              </select>
              <select v-else-if="column.type==='BOOLEAN'" :id="'admin-'+column.name" v-model="editor[column.name]"
                :disabled="busy" :required="column.required && !column.default" @change="validate(column)"
                :aria-invalid="Boolean(errors[column.name])" :aria-describedby="'help-'+column.name+' error-'+column.name">
                <option value="">{{column.default ? 'Usar el valor predeterminado' : 'Seleccionar'}}</option>
                <option :value="true">Sí</option><option :value="false">No</option>
              </select>
              <admin-date-picker v-else-if="column.type==='DATE' || column.type.startsWith('TIMESTAMP')"
                :field-id="'admin-'+column.name" v-model="editor[column.name]" :disabled="busy"
                :required="column.required && !column.default" :timed="column.type.startsWith('TIMESTAMP') && !(selected==='compra' && column.name==='fecha')"
                @validate="validate(column)" />
              <select v-else-if="selected==='compra' && column.name==='estado'" :id="'admin-'+column.name" v-model="editor.estado" :disabled="busy">
                <option value="">Borrador (predeterminado)</option><option value="borrador">Borrador</option><option value="confirmada">Confirmada</option>
                <option v-if="editKey && editor.estado==='parcial'" value="parcial">Recibida parcialmente</option>
                <option v-if="editKey && editor.estado==='recibida'" value="recibida">Recibida</option><option value="anulada">Anulada</option>
              </select>
              <select v-else-if="selected==='compra' && column.name==='moneda'" :id="'admin-'+column.name" v-model="editor.moneda" :disabled="busy">
                <option value="">Dólar estadounidense (predeterminado)</option><option value="USD">Dólar estadounidense (USD)</option>
                <option v-if="editor.moneda && editor.moneda!=='USD'" :value="editor.moneda">{{editor.moneda}}</option>
              </select>
              <input v-else :id="'admin-'+column.name" v-bind="fieldControl(column)" v-model="editor[column.name]"
                :disabled="busy" :required="column.required && !column.default" @blur="validate(column)" @input="errors[column.name]=''"
                :aria-invalid="Boolean(errors[column.name])" :aria-describedby="'help-'+column.name+' error-'+column.name">
              <small :id="'help-'+column.name" class="admin-field-note">
                {{ references[column.name] && !related[references[column.name].table]?.size
                  ? 'Crea primero un registro en ' + displayLabel(references[column.name].table) + '.'
                  : fieldHint(column) }}
              </small>
              <small :id="'error-'+column.name" class="admin-field-error" aria-live="polite">{{errors[column.name]}}</small>
            </div>
          </div>
          <button :disabled="busy">Guardar</button>
          <button v-if="editKey" type="button" :disabled="busy" @click="edit(null)">Cerrar edición</button>
        </form>
        </template>
      </section>
      <section v-if="activePanel === 'seguridad'" class="account-panel">
        <h2>Seguridad</h2>
        <form @submit.prevent="changePassword">
          <label>Contraseña actual <input name="actual" type="password" autocomplete="current-password" required></label>
          <label>Nueva contraseña <input name="nueva" type="password" minlength="10" maxlength="128" autocomplete="new-password" required></label>
          <label>Confirma la nueva contraseña <input name="confirmacion" type="password" minlength="10" maxlength="128" autocomplete="new-password" required></label>
          <button class="account-primary" :disabled="busy">Actualizar contraseña</button>
        </form>
      </section>
    </template>
  `;
