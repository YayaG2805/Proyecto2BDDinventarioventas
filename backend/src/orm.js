import { Sequelize, DataTypes } from "sequelize";
import dotenv from "dotenv";

dotenv.config();

export const sequelize = new Sequelize(
  process.env.POSTGRES_DB || "proyecto3_inventario",
  process.env.POSTGRES_USER || "proy3",
  process.env.POSTGRES_PASSWORD || "secret",
  {
    host: process.env.POSTGRES_HOST || "db",
    port: Number(process.env.POSTGRES_PORT || 5432),
    dialect: "postgres",
    logging: false,
  },
);

const opts = { timestamps: false, underscored: true, freezeTableName: true };

export const Categoria = sequelize.define(
  "categoria",
  {
    id_categoria: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    nombre:       { type: DataTypes.STRING(50), allowNull: false },
    descripcion:  { type: DataTypes.TEXT },
  },
  opts,
);

export const Proveedor = sequelize.define(
  "proveedor",
  {
    id_proveedor: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    nombre:       { type: DataTypes.STRING(100), allowNull: false },
    nit:          { type: DataTypes.STRING(20) },
    telefono:     { type: DataTypes.STRING(20) },
    email:        { type: DataTypes.STRING(100) },
    direccion:    { type: DataTypes.TEXT },
    activo:       { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  opts,
);

export const Producto = sequelize.define(
  "producto",
  {
    id_producto:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    nombre:        { type: DataTypes.STRING(100), allowNull: false },
    descripcion:   { type: DataTypes.TEXT },
    precio_compra: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    precio_venta:  { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    stock:         { type: DataTypes.INTEGER, defaultValue: 0 },
    stock_minimo:  { type: DataTypes.INTEGER, defaultValue: 5 },
    id_categoria:  { type: DataTypes.INTEGER, allowNull: false },
    id_proveedor:  { type: DataTypes.INTEGER, allowNull: false },
    activo:        { type: DataTypes.BOOLEAN, defaultValue: true },
    fecha_creacion: { type: DataTypes.DATE },
  },
  opts,
);

export const Cliente = sequelize.define(
  "cliente",
  {
    id_cliente:     { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    nombre:         { type: DataTypes.STRING(50), allowNull: false },
    apellido:       { type: DataTypes.STRING(50), allowNull: false },
    nit:            { type: DataTypes.STRING(20) },
    email:          { type: DataTypes.STRING(100) },
    telefono:       { type: DataTypes.STRING(20) },
    fecha_registro: { type: DataTypes.DATE },
  },
  opts,
);

// Asociaciones para joins ORM
Producto.belongsTo(Categoria, { foreignKey: "id_categoria", as: "categoriaData" });
Producto.belongsTo(Proveedor, { foreignKey: "id_proveedor", as: "proveedorData" });
Categoria.hasMany(Producto, { foreignKey: "id_categoria" });
Proveedor.hasMany(Producto, { foreignKey: "id_proveedor" });
