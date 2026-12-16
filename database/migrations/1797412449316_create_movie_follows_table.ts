import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'movie_follows'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()

      // Clé étrangère vers users, si l'utilisateur est supprimé, ses suivis disparaissent (CASCADE)
      table
        .integer('user_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')

      // Clé étrangère vers movies, si le film est supprimé, ses suivis disparaissent (CASCADE)
      table
        .integer('movie_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('movies')
        .onDelete('CASCADE')

      // Date d'envoi de l'alerte du jour J, null tant que l'alerte n'a pas encore été envoyée)
      table.timestamp('notified_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      // un utilisateur ne peut pas suivre deux fois le même film
      table.unique(['user_id', 'movie_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}