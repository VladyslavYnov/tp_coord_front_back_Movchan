# -*- encoding: utf-8 -*-
"""
Copyright (c) 2019 - present AppSeed.us
"""

import os
import jwt
from datetime import datetime, timedelta
from apps.base.models.company import Company
from flask import render_template, redirect, request, url_for, current_app, jsonify
from flask_login import (
    current_user,
    login_user,
    logout_user
)

from apps import db, login_manager
from apps.authentication import blueprint
from apps.authentication.forms import LoginForm, CreateAccountForm

from apps.authentication.util import verify_pass

from apps.authentication.models import Users
from flasgger.utils import swag_from

# JWT secret (should match Hasura config - must be at least 32 characters)
JWT_SECRET = os.environ.get("JWT_SECRET", "myjwtsecretkeyforhasura2024secure123456789")


@blueprint.route('/')
def route_default():
    return redirect(url_for('authentication_blueprint.login'))


# Login & Registration

@blueprint.route('/login', methods=['GET', 'POST'])
@swag_from('swagger/login_specs.yml', methods=['GET'])
@swag_from('swagger/login_specs.yml', methods=['POST'])
def login():
    login_form = LoginForm(request.form)

    if 'login' in request.form:

        # read form data
        username = request.form['username']
        password = request.form['password']

        # Locate user
        user = Users.query.filter_by(username=username).first()

        # Check the password
        if user and verify_pass(password, user.password):

            login_user(user)
            return redirect('/apidocs')

        # Something (user or pass) is not ok
        return render_template('accounts/login.html',
                               msg='Mauvais pseudo ou mot de passe',
                               form=login_form)

    logout_user()
    return render_template('accounts/login.html',
                               form=login_form)


@blueprint.route('/register', methods=['GET', 'POST'])
def register():
    create_account_form = CreateAccountForm(request.form)
    if 'register' in request.form:

        form_data = request.form.copy()

        username = request.form['username']
        email = request.form['email']
        company_id = int(request.form['company']) if request.form['company'] else None
        form_data['company_id'] = company_id
        form_data.pop('company', None)

        # Check usename exists
        user = Users.query.filter_by(username=username).first()
        if user:
            return render_template('accounts/register.html',
                                   msg='Pseudo déjà utilisé',
                                   success=False,
                                   form=create_account_form)

        # Check email exists
        user = Users.query.filter_by(email=email).first()
        if user:
            return render_template('accounts/register.html',
                                   msg='Adresse mail déjà utilisée',
                                   success=False,
                                   form=create_account_form)

        # else we can create the user
        user = Users(**form_data)
        db.session.add(user)
        db.session.commit()

        return render_template('accounts/register.html',
                               msg='Utilisateur créé, <a href="/login">se connecter</a>',
                               success=True,
                               form=create_account_form)

    else:
        companies = Company.query.all()
        create_account_form.company.choices = [('', 'Select a company...')] + [(str(company.id), company.name) for company in companies]
        return render_template('accounts/register.html', form=create_account_form)


@blueprint.route('/logout')
def logout():
    logout_user()
    return redirect(url_for('authentication_blueprint.login'))


# ------------------------------
# API JWT Authentication Endpoints
# ------------------------------

@blueprint.route('/api/login', methods=['POST'])
def api_login():
    """API endpoint for JWT authentication"""
    if not request.is_json:
        return jsonify({"error": "Content-Type must be application/json"}), 400
    
    data = request.get_json()
    username = data.get("username")
    password = data.get("password")
    
    if not username or not password:
        return jsonify({"error": "Username and password are required"}), 400
    
    # Locate user
    user = Users.query.filter_by(username=username).first()
    
    # Check the password
    if user and verify_pass(password, user.password):
        # Create JWT token with Hasura claims
        exp = datetime.utcnow() + timedelta(days=7)  # Token expires in 7 days
        payload = {
            "sub": str(user.id),
            "email": user.email,
            "username": user.username,
            "exp": exp,
            "iat": datetime.utcnow(),
            "https://hasura.io/jwt/claims": {
                "x-hasura-default-role": "user",
                "x-hasura-allowed-roles": ["user"],
                "x-hasura-user-id": str(user.id),
                "x-hasura-company-id": str(user.company_id) if user.company_id else None
            }
        }
        token = jwt.encode(payload, JWT_SECRET, algorithm="HS256")
        
        # jwt.encode returns bytes in older versions, string in newer versions
        if isinstance(token, bytes):
            token = token.decode('utf-8')
        
        return jsonify({
            "token": token,
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "company_id": user.company_id
            }
        }), 200
    
    return jsonify({"error": "Invalid credentials"}), 401


@blueprint.route('/api/register', methods=['POST'])
def api_register():
    """API endpoint for user registration"""
    if not request.is_json:
        return jsonify({"error": "Content-Type must be application/json"}), 400
    
    data = request.get_json()
    username = data.get("username")
    email = data.get("email")
    password = data.get("password")
    company_id = data.get("company_id")
    
    if not username or not email or not password:
        return jsonify({"error": "Username, email and password are required"}), 400
    
    # Check username exists
    user = Users.query.filter_by(username=username).first()
    if user:
        return jsonify({"error": "Username already exists"}), 400
    
    # Check email exists
    user = Users.query.filter_by(email=email).first()
    if user:
        return jsonify({"error": "Email already exists"}), 400
    
    # Create new user
    try:
        user = Users(
            username=username,
            email=email,
            password=password,
            company_id=company_id
        )
        db.session.add(user)
        db.session.commit()
        
        return jsonify({
            "message": "User created successfully",
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "company_id": user.company_id
            }
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500


@blueprint.route('/api/verify', methods=['POST'])
def api_verify():
    """API endpoint to verify JWT token"""
    auth_header = request.headers.get("Authorization")
    if not auth_header:
        return jsonify({"error": "Authorization header is required"}), 401
    
    try:
        token = auth_header.split(" ")[1]  # Remove "Bearer " prefix
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        return jsonify({
            "valid": True,
            "user_id": payload.get("sub"),
            "claims": payload.get("https://hasura.io/jwt/claims", {})
        }), 200
    except jwt.ExpiredSignatureError:
        return jsonify({"error": "Token has expired"}), 401
    except jwt.InvalidTokenError:
        return jsonify({"error": "Invalid token"}), 401
    except Exception as e:
        return jsonify({"error": str(e)}), 401


# Errors

@login_manager.unauthorized_handler
def unauthorized_handler():
    return render_template('home/page-403.html'), 403


@blueprint.errorhandler(403)
def access_forbidden(error):
    return render_template('home/page-403.html'), 403


@blueprint.errorhandler(404)
def not_found_error(error):
    return render_template('home/page-404.html'), 404


@blueprint.errorhandler(500)
def internal_error(error):
    return render_template('home/page-500.html'), 500
